import AppKit
import SwiftUI
import UniformTypeIdentifiers

struct InspectorView: View {
    private var store: LibraryStore { .shared }
    let selection: Set<UUID>

    var body: some View {
        Group {
            if selection.count == 1, let id = selection.first, let binding = store.binding(for: id) {
                ItemDetailForm(item: binding)
                    .id(id)
            } else if selection.count > 1 {
                MultiSelectionPanel(ids: selection)
            } else {
                CollectionSummary()
            }
        }
    }
}

// MARK: - Single item

private struct ItemDetailForm: View {
    private var store: LibraryStore { .shared }
    @Binding var item: MediaItem
    @State private var isDropTargeted = false
    @State private var isPickingImage = false

    var body: some View {
        // Suggestion lists are computed here, not inside .textInputSuggestions: that content is
        // rendered in a separate popup that can't see the environment, so reading `store` there crashes.
        let artistSuggestions = matches(\.artist, current: item.artist)
        let labelSuggestions = matches(\.label, current: item.label)
        let genreSuggestions = matches(\.genre, current: item.genre)
        let locationSuggestions = matches(\.location, current: item.location)
        Form {
            Section {
                artwork
                    .listRowInsets(EdgeInsets(top: 4, leading: 0, bottom: 4, trailing: 0))
                quickActions
            }

            Section {
                TextField("Title", text: $item.title)
                TextField(item.format.creatorLabel, text: $item.artist)
                    .textInputSuggestions { SuggestionRows(values: artistSuggestions) }
                Picker("Format", selection: $item.format) {
                    ForEach(MediaFormat.allCases) { f in
                        Label(f.name, systemImage: f.symbol).tag(f)
                    }
                }
                TextField("Year", text: yearText)
            }

            Section("Release") {
                TextField("Label", text: $item.label)
                    .textInputSuggestions { SuggestionRows(values: labelSuggestions) }
                TextField("Catalog #", text: $item.catalogNumber)
                TextField("Barcode", text: $item.barcode)
                TextField("Genre", text: $item.genre)
                    .textInputSuggestions { SuggestionRows(values: genreSuggestions) }
            }

            Section("Your Copy") {
                Picker(item.format == .vinyl || item.format == .cassette || item.format == .cd ? "Media" : "Condition",
                       selection: $item.condition) {
                    ForEach(MediaCondition.allCases) { Text($0.name).tag($0) }
                }
                Picker("Sleeve / Case", selection: $item.sleeveCondition) {
                    ForEach(MediaCondition.allCases) { Text($0.name).tag($0) }
                }
                TextField("Shelf / Location", text: $item.location, prompt: Text("e.g. Living room, Crate 3"))
                    .textInputSuggestions { SuggestionRows(values: locationSuggestions) }
                LabeledContent("Rating") { RatingControl(rating: $item.rating) }
                LabeledContent("Added") {
                    Text(item.dateAdded, format: .dateTime.day().month().year())
                }
                if let url = item.discogsURL {
                    LabeledContent("Discogs") {
                        Link("View Release", destination: url)
                    }
                }
            }

            Section("Notes") {
                TextEditor(text: $item.notes)
                    .font(.body)
                    .frame(minHeight: 80)
                    .scrollContentBackground(.hidden)
            }
        }
        .formStyle(.grouped)
        .fileImporter(isPresented: $isPickingImage, allowedContentTypes: [.image]) { result in
            if case .success(let url) = result { loadImage(from: url) }
        }
    }

    // MARK: Artwork

    private var artwork: some View {
        ArtworkView(item: item, cornerRadius: 10)
            .overlay {
                RoundedRectangle(cornerRadius: 10, style: .continuous)
                    .strokeBorder(Color.accentColor, style: StrokeStyle(lineWidth: 3, dash: [8, 5]))
                    .opacity(isDropTargeted ? 1 : 0)
            }
            .overlay(alignment: .top) {
                if !item.hasArtwork {
                    Text("Drop cover art here")
                        .font(.caption.weight(.medium))
                        .padding(.horizontal, 10).padding(.vertical, 5)
                        .background(.ultraThinMaterial, in: Capsule())
                        .padding(10)
                }
            }
            .overlay(alignment: .bottom) {
                if !item.hasArtwork {
                    Button {
                        UIState.shared.findCoverArt(for: [item.id])
                    } label: {
                        Label("Find Cover Art", systemImage: "magnifyingglass")
                    }
                    .buttonStyle(.borderedProminent)
                    .controlSize(.large)
                    .padding(14)
                }
            }
            .onDrop(of: [.fileURL, .image], isTargeted: $isDropTargeted) { providers in
                handleDrop(providers)
            }
            .contextMenu {
                Button("Find Cover Art…") { UIState.shared.findCoverArt(for: [item.id]) }
                Button("Choose Image…") { isPickingImage = true }
                Button("Paste Image") { pasteImage() }
                    .disabled(NSImage(pasteboard: .general) == nil)
                if item.hasArtwork {
                    Divider()
                    Button("Remove Artwork", role: .destructive) { store.setArtwork(nil, for: item.id) }
                }
            }
            .animation(.spring(duration: 0.25, bounce: 0), value: isDropTargeted)
            .frame(maxWidth: .infinity, maxHeight: 360) // tall covers (VHS, DVD) stay a sensible height
    }

    private var quickActions: some View {
        HStack(spacing: 8) {
            Toggle(isOn: $item.isFavorite) {
                Label("Favorite", systemImage: item.isFavorite ? "heart.fill" : "heart")
            }
            .toggleStyle(.button)
            .tint(.pink)

            Toggle(isOn: $item.isWishlist) {
                Label("Wishlist", systemImage: "sparkles")
            }
            .toggleStyle(.button)
            .tint(.orange)

            Spacer()

            Button { UIState.shared.findCoverArt(for: [item.id]) } label: {
                Label("Find Cover Art", systemImage: "magnifyingglass")
            }
            .labelStyle(.iconOnly)
            .help("Find cover art online (⇧⌘K)")

            Button { isPickingImage = true } label: {
                Label("Choose Artwork", systemImage: "photo")
            }
            .labelStyle(.iconOnly)
            .help("Choose cover art — or drag an image onto the cover")
        }
        .fixedSize(horizontal: false, vertical: true)
        .lineLimit(1)
    }

    private var yearText: Binding<String> {
        Binding {
            item.year.map(String.init) ?? ""
        } set: { text in
            let digits = text.filter(\.isNumber).prefix(4)
            item.year = Int(digits)
        }
    }

    private func matches(_ keyPath: KeyPath<MediaItem, String>, current: String) -> [String] {
        Array(store.suggestions(for: keyPath)
            .filter { current.isEmpty || ($0.localizedCaseInsensitiveContains(current) && $0 != current) }
            .prefix(8))
    }

    private func handleDrop(_ providers: [NSItemProvider]) -> Bool {
        guard let provider = providers.first else { return false }
        let id = item.id
        if provider.hasItemConformingToTypeIdentifier(UTType.fileURL.identifier) {
            _ = provider.loadObject(ofClass: URL.self) { url, _ in
                guard let url, let image = NSImage(contentsOf: url) else { return }
                Task { @MainActor in store.setArtwork(image, for: id) }
            }
            return true
        }
        if provider.canLoadObject(ofClass: NSImage.self) {
            _ = provider.loadObject(ofClass: NSImage.self) { image, _ in
                guard let image = image as? NSImage else { return }
                Task { @MainActor in store.setArtwork(image, for: id) }
            }
            return true
        }
        return false
    }

    private func loadImage(from url: URL) {
        let access = url.startAccessingSecurityScopedResource()
        defer { if access { url.stopAccessingSecurityScopedResource() } }
        if let image = NSImage(contentsOf: url) { store.setArtwork(image, for: item.id) }
    }

    private func pasteImage() {
        if let image = NSImage(pasteboard: .general) { store.setArtwork(image, for: item.id) }
    }
}

/// Autocomplete rows built only from plain values (see the note in ItemDetailForm.body).
struct SuggestionRows: View {
    let values: [String]
    var body: some View {
        ForEach(values, id: \.self) { Text($0).textInputCompletion($0) }
    }
}

// MARK: - Rating

struct RatingControl: View {
    @Binding var rating: Int

    var body: some View {
        HStack(spacing: 3) {
            ForEach(1...5, id: \.self) { star in
                Image(systemName: star <= rating ? "star.fill" : "star")
                    .foregroundStyle(star <= rating ? Color.yellow : Color.secondary.opacity(0.5))
                    .contentShape(Rectangle())
                    .onTapGesture {
                        // Clicking the current rating clears it — no separate "clear" control needed.
                        rating = (rating == star) ? 0 : star
                    }
            }
        }
        .accessibilityElement()
        .accessibilityLabel("Rating")
        .accessibilityValue(rating == 0 ? "None" : "\(rating) of 5 stars")
        .accessibilityAdjustableAction { direction in
            switch direction {
            case .increment: rating = min(5, rating + 1)
            case .decrement: rating = max(0, rating - 1)
            @unknown default: break
            }
        }
    }
}

// MARK: - Nothing selected: an at-a-glance overview

private struct CollectionSummary: View {
    private var store: LibraryStore { .shared }

    var body: some View {
        let owned = store.items.filter { !$0.isWishlist }
        let total = max(owned.count, 1)
        Form {
            Section {
                VStack(spacing: 2) {
                    Text("\(owned.count)")
                        .font(.system(size: 44, weight: .bold, design: .rounded))
                        .tracking(-1)
                        .monospacedDigit()
                    Text(owned.count == 1 ? "item in your collection" : "items in your collection")
                        .foregroundStyle(.secondary)
                }
                .frame(maxWidth: .infinity)
                .padding(.vertical, 6)
            }

            if !owned.isEmpty {
                Section("By Format") {
                    ForEach(store.formatsInUse) { format in
                        let n = owned.filter { $0.format == format }.count
                        VStack(alignment: .leading, spacing: 5) {
                            HStack {
                                Label(format.name, systemImage: format.symbol)
                                    .labelStyle(TintedIconLabelStyle(tint: format.tint))
                                Spacer()
                                Text("\(n)").monospacedDigit().foregroundStyle(.secondary)
                            }
                            GeometryReader { geo in
                                Capsule().fill(.quaternary)
                                    .overlay(alignment: .leading) {
                                        Capsule().fill(format.tint.gradient)
                                            .frame(width: max(6, geo.size.width * CGFloat(n) / CGFloat(total)))
                                    }
                            }
                            .frame(height: 5)
                        }
                        .padding(.vertical, 2)
                    }
                }
            }

            Section {
                Text("Select an item to see and edit its details.")
                    .font(.callout)
                    .foregroundStyle(.secondary)
                    .frame(maxWidth: .infinity)
            }
        }
        .formStyle(.grouped)
    }
}

// MARK: - Multiple items

private struct MultiSelectionPanel: View {
    private var store: LibraryStore { .shared }
    let ids: Set<UUID>
    @State private var location = ""

    var body: some View {
        let locations = store.locations
        let items = ids.compactMap(store.item)
        Form {
            Section {
                VStack(spacing: 6) {
                    ZStack {
                        ForEach(Array(items.prefix(3).enumerated()), id: \.element.id) { i, item in
                            ArtworkView(item: item)
                                .frame(width: 120, height: 120)
                                .rotationEffect(.degrees(Double(i - 1) * 6))
                                .offset(x: CGFloat(i - 1) * 18)
                                .shadow(color: .black.opacity(0.15), radius: 4, y: 2)
                        }
                    }
                    .frame(height: 150)
                    Text("\(items.count) Items Selected").font(.headline)
                }
                .frame(maxWidth: .infinity)
            }

            Section("Change All") {
                Picker("Format", selection: Binding(
                    get: { Set(items.map(\.format)).count == 1 ? items.first?.format : nil },
                    set: { f in if let f { store.modify(ids) { $0.format = f } } }
                )) {
                    Text("Mixed").tag(MediaFormat?.none).disabled(true)
                    ForEach(MediaFormat.allCases) { Text($0.name).tag(MediaFormat?.some($0)) }
                }
                HStack {
                    TextField("Shelf / Location", text: $location)
                        .textInputSuggestions { SuggestionRows(values: locations) }
                        .onSubmit(applyLocation)
                    Button("Apply", action: applyLocation).disabled(location.isEmpty)
                }
                Button(items.allSatisfy(\.isFavorite) ? "Remove from Favorites" : "Add All to Favorites") {
                    let fav = !items.allSatisfy(\.isFavorite)
                    store.modify(ids) { $0.isFavorite = fav }
                }
                Button("Find Cover Art for \(items.count) Items…") { UIState.shared.findCoverArt(for: ids) }
                Button(items.allSatisfy(\.isWishlist) ? "Mark All as Owned" : "Move All to Wishlist") {
                    let wish = !items.allSatisfy(\.isWishlist)
                    store.modify(ids) { $0.isWishlist = wish }
                }
            }
        }
        .formStyle(.grouped)
    }

    private func applyLocation() {
        let value = location.trimmingCharacters(in: .whitespaces)
        store.modify(ids) { $0.location = value }
        location = ""
    }
}
