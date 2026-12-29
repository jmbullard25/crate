import AppKit
import Observation
import SwiftUI

enum SidebarItem: Hashable {
    case all, favorites, recent, wishlist
    case format(MediaFormat)
    case location(String)

    var title: String {
        switch self {
        case .all: "All Items"
        case .favorites: "Favorites"
        case .recent: "Recently Added"
        case .wishlist: "Wishlist"
        case .format(let f): f.name
        case .location(let l): l
        }
    }
}

/// Holds the whole collection, persists it as JSON, and stores artwork as files beside it.
///
/// Library location: ~/Library/Application Support/Crate/  (override with CRATE_LIBRARY_DIR)
@MainActor
@Observable
final class LibraryStore {
    static let shared = LibraryStore()
    private(set) var items: [MediaItem] = []
    var loadError: String?

    @ObservationIgnored private let directory: URL
    @ObservationIgnored private var saveTask: Task<Void, Never>?
    @ObservationIgnored private var artworkCache: [UUID: NSImage] = [:]
    /// Bumped whenever artwork changes so views re-render.
    private(set) var artworkRevision = 0

    private var libraryURL: URL { directory.appendingPathComponent("library.json") }
    private var artworkDir: URL { directory.appendingPathComponent("Artwork", isDirectory: true) }

    init() {
        if let override = ProcessInfo.processInfo.environment["CRATE_LIBRARY_DIR"] {
            directory = URL(fileURLWithPath: override, isDirectory: true)
        } else {
            let support = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
            directory = support.appendingPathComponent("Crate", isDirectory: true)
        }
        try? FileManager.default.createDirectory(at: artworkDir, withIntermediateDirectories: true)
        load()
    }

    var libraryFolder: URL { directory }

    // MARK: Queries

    func items(in sidebar: SidebarItem, matching query: String) -> [MediaItem] {
        let cutoff = Calendar.current.date(byAdding: .day, value: -30, to: .now) ?? .distantPast
        return items.filter { item in
            let inSection: Bool = switch sidebar {
            case .all: !item.isWishlist
            case .favorites: item.isFavorite
            case .recent: item.dateAdded >= cutoff && !item.isWishlist
            case .wishlist: item.isWishlist
            case .format(let f): item.format == f && !item.isWishlist
            case .location(let l): item.location == l && !item.isWishlist
            }
            return inSection && item.matches(query)
        }
    }

    func count(for sidebar: SidebarItem) -> Int { items(in: sidebar, matching: "").count }

    var formatsInUse: [MediaFormat] {
        let used = Set(items.filter { !$0.isWishlist }.map(\.format))
        return MediaFormat.allCases.filter(used.contains)
    }

    var locations: [String] {
        Array(Set(items.map(\.location).filter { !$0.isEmpty }))
            .sorted { $0.localizedStandardCompare($1) == .orderedAscending }
    }

    /// Distinct values already in the library — used for autocomplete suggestions.
    func suggestions(for keyPath: KeyPath<MediaItem, String>) -> [String] {
        Array(Set(items.map { $0[keyPath: keyPath] }.filter { !$0.isEmpty }))
            .sorted { $0.localizedStandardCompare($1) == .orderedAscending }
    }

    func item(_ id: UUID) -> MediaItem? { items.first { $0.id == id } }

    /// Items for the cover picker, sorted the way a record shop files them.
    func orderedForCoverSearch(_ ids: Set<UUID>) -> [UUID] {
        items.filter { ids.contains($0.id) }
            .sorted { ($0.formatName, $0.sortArtist, $0.sortTitle) < ($1.formatName, $1.sortArtist, $1.sortTitle) }
            .map(\.id)
    }

    func binding(for id: UUID) -> Binding<MediaItem>? {
        guard item(id) != nil else { return nil }
        return Binding(
            get: { [weak self] in self?.item(id) ?? MediaItem() },
            set: { [weak self] in self?.update($0) }
        )
    }

    // MARK: Mutations

    func add(contentsOf newItems: [MediaItem]) {
        items.append(contentsOf: newItems)
        scheduleSave()
    }

    func add(_ item: MediaItem) {
        items.append(item)
        scheduleSave()
    }

    func update(_ item: MediaItem) {
        guard let i = items.firstIndex(where: { $0.id == item.id }), items[i] != item else { return }
        items[i] = item
        scheduleSave()
    }

    func modify(_ ids: Set<UUID>, _ change: (inout MediaItem) -> Void) {
        for i in items.indices where ids.contains(items[i].id) { change(&items[i]) }
        scheduleSave()
    }

    func duplicate(_ id: UUID) -> UUID? {
        guard var copy = item(id) else { return nil }
        let original = copy.id
        copy.id = UUID()
        copy.dateAdded = .now
        if copy.hasArtwork, let data = try? Data(contentsOf: artworkURL(original)) {
            try? data.write(to: artworkURL(copy.id))
        }
        add(copy)
        return copy.id
    }

    /// Deletes are undoable (⌘Z) — artwork files are kept until the app quits so undo can restore them.
    func delete(_ ids: Set<UUID>, undoManager: UndoManager?) {
        let removed = items.filter { ids.contains($0.id) }
        guard !removed.isEmpty else { return }
        items.removeAll { ids.contains($0.id) }
        scheduleSave()
        undoManager?.registerUndo(withTarget: self) { store in
            MainActor.assumeIsolated {
                for item in removed { store.add(item) }
                store.undoManager(undoManager, redoDelete: ids)
            }
        }
        undoManager?.setActionName(removed.count == 1 ? "Delete Item" : "Delete \(removed.count) Items")
    }

    private func undoManager(_ um: UndoManager?, redoDelete ids: Set<UUID>) {
        um?.registerUndo(withTarget: self) { store in
            MainActor.assumeIsolated { store.delete(ids, undoManager: um) }
        }
    }

    // MARK: Artwork

    private func artworkURL(_ id: UUID) -> URL { artworkDir.appendingPathComponent("\(id.uuidString).jpg") }

    func artwork(for item: MediaItem) -> NSImage? {
        _ = artworkRevision
        guard item.hasArtwork else { return nil }
        if let cached = artworkCache[item.id] { return cached }
        let image = NSImage(contentsOf: artworkURL(item.id))
        artworkCache[item.id] = image
        return image
    }

    func setArtwork(_ image: NSImage?, for id: UUID) {
        guard var item = item(id) else { return }
        if let image, let data = image.downscaledJPEG(maxDimension: 800) {
            try? data.write(to: artworkURL(id), options: .atomic)
            artworkCache[id] = NSImage(data: data)
            item.hasArtwork = true
        } else {
            try? FileManager.default.removeItem(at: artworkURL(id))
            artworkCache[id] = nil
            item.hasArtwork = false
        }
        update(item)
        artworkRevision += 1
    }

    // MARK: Persistence

    private func load() {
        guard FileManager.default.fileExists(atPath: libraryURL.path) else { return }
        do {
            let data = try Data(contentsOf: libraryURL)
            let decoder = JSONDecoder()
            decoder.dateDecodingStrategy = .iso8601
            items = try decoder.decode([MediaItem].self, from: data)
        } catch {
            // Never overwrite a library we couldn't read — keep a copy aside first.
            let backup = directory.appendingPathComponent("library-unreadable-\(Int(Date().timeIntervalSince1970)).json")
            try? FileManager.default.copyItem(at: libraryURL, to: backup)
            loadError = "Your library file couldn't be read. A copy was saved as \(backup.lastPathComponent)."
        }
    }

    private func scheduleSave() {
        saveTask?.cancel()
        saveTask = Task { [weak self] in
            try? await Task.sleep(for: .milliseconds(400))
            guard !Task.isCancelled else { return }
            self?.saveNow()
        }
    }

    func saveNow() {
        let encoder = JSONEncoder()
        encoder.outputFormatting = [.prettyPrinted, .sortedKeys]
        encoder.dateEncodingStrategy = .iso8601
        guard let data = try? encoder.encode(items) else { return }
        try? data.write(to: libraryURL, options: .atomic)
    }

    /// Removes artwork files no longer referenced (called at quit, after undo is no longer possible).
    func pruneOrphanedArtwork() {
        let keep = Set(items.filter(\.hasArtwork).map { "\($0.id.uuidString).jpg" })
        let files = (try? FileManager.default.contentsOfDirectory(atPath: artworkDir.path)) ?? []
        for file in files where !keep.contains(file) {
            try? FileManager.default.removeItem(at: artworkDir.appendingPathComponent(file))
        }
    }

    // MARK: Discogs import

    struct ImportSummary {
        var added: Int
        var skipped: Int
        var isWishlist = false
        var error: String?

        var title: String { error == nil ? "Import Complete" : "Couldn't Import" }
        var message: String {
            if let error { return error }
            var parts = ["Added \(added) \(added == 1 ? "item" : "items") to your \(isWishlist ? "wishlist" : "collection")."]
            if skipped > 0 { parts.append("\(skipped) already in your library were skipped.") }
            if added > 0 { parts.append("Choose Edit → Undo to remove them.") }
            return parts.joined(separator: " ")
        }
    }

    func importCollection(from url: URL, undoManager: UndoManager?) -> ImportSummary {
        let access = url.startAccessingSecurityScopedResource()
        defer { if access { url.stopAccessingSecurityScopedResource() } }
        do {
            let text = try String(contentsOf: url, encoding: .utf8)
            let result = try CollectionImport.parse(text, existing: items)
            guard !result.items.isEmpty else { return ImportSummary(added: 0, skipped: result.skippedDuplicates) }
            add(contentsOf: result.items)
            let ids = Set(result.items.map(\.id))
            undoManager?.registerUndo(withTarget: self) { store in
                MainActor.assumeIsolated { store.delete(ids, undoManager: nil) }
            }
            undoManager?.setActionName("Import \(result.items.count) Items")
            return ImportSummary(added: result.items.count, skipped: result.skippedDuplicates,
                                 isWishlist: result.items.allSatisfy(\.isWishlist))
        } catch {
            return ImportSummary(added: 0, skipped: 0, error: error.localizedDescription)
        }
    }

    // MARK: CSV export

    func exportCSV() -> String {
        let header = ["Title", "Artist", "Format", "Year", "Label", "Catalog #", "Barcode", "Genre", "Condition", "Sleeve", "Location", "Rating", "Favorite", "Wishlist", "Date Added", "Discogs Release", "Notes"]
        func esc(_ s: String) -> String { "\"\(s.replacingOccurrences(of: "\"", with: "\"\""))\"" }
        let df = ISO8601DateFormatter()
        // The formatter can round up to the next second; the library file and CrateImport round down.
        func wholeSecond(_ d: Date) -> Date { Date(timeIntervalSince1970: d.timeIntervalSince1970.rounded(.down)) }
        let rows = items.map { i in
            [i.title, i.artist, i.format.name, i.year.map(String.init) ?? "", i.label, i.catalogNumber, i.barcode, i.genre,
             i.condition == .unknown ? "" : i.condition.short,
             i.sleeveCondition == .unknown ? "" : i.sleeveCondition.short, i.location, i.rating > 0 ? String(i.rating) : "",
             i.isFavorite ? "Yes" : "", i.isWishlist ? "Yes" : "", df.string(from: wholeSecond(i.dateAdded)),
             i.discogsID.map(String.init) ?? "", i.notes]
                .map(esc).joined(separator: ",")
        }
        return ([header.map(esc).joined(separator: ",")] + rows).joined(separator: "\n")
    }
}

extension NSImage {
    func downscaledJPEG(maxDimension: CGFloat) -> Data? {
        guard let cg = cgImage(forProposedRect: nil, context: nil, hints: nil) else { return nil }
        let w = CGFloat(cg.width), h = CGFloat(cg.height)
        let scale = min(1, maxDimension / max(w, h))
        let size = CGSize(width: (w * scale).rounded(), height: (h * scale).rounded())
        guard let ctx = CGContext(data: nil, width: Int(size.width), height: Int(size.height), bitsPerComponent: 8,
                                  bytesPerRow: 0, space: CGColorSpace(name: CGColorSpace.sRGB)!,
                                  bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { return nil }
        ctx.interpolationQuality = .high
        ctx.draw(cg, in: CGRect(origin: .zero, size: size))
        guard let scaled = ctx.makeImage() else { return nil }
        return NSBitmapImageRep(cgImage: scaled).representation(using: .jpeg, properties: [.compressionFactor: 0.85])
    }
}
