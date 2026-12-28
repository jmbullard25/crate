import AppKit
import SwiftUI

/// Steps through a queue of items and lets you pick each cover from open sources.
@MainActor
@Observable
final class CoverPickerModel {
    private var store: LibraryStore { .shared }
    let queue: [UUID]
    private(set) var index = 0
    /// Editing the search text searches again after a short pause.
    var query = "" {
        didSet { if query != searchedQuery { scheduleSearch() } }
    }
    @ObservationIgnored private var searchedQuery = ""
    @ObservationIgnored private var debounce: Task<Void, Never>?
    private(set) var candidates: [CoverCandidate] = []
    private(set) var isLoading = false
    private(set) var isApplying = false
    private(set) var applyFailed = false
    var selected: CoverCandidate.ID?
    private(set) var applied = 0
    /// Thumbnails that failed to load (e.g. a release group with no front cover) are hidden.
    private(set) var broken: Set<CoverCandidate.ID> = []

    @ObservationIgnored private var prefetched: [UUID: Task<[CoverCandidate], Never>] = [:]
    @ObservationIgnored private var searchTask: Task<Void, Never>?

    init(queue: [UUID]) {
        self.queue = queue
        if let first = queue.first.flatMap({ LibraryStore.shared.item($0) }) {
            searchedQuery = CoverArtService.defaultQuery(for: first)
            query = searchedQuery
        }
    }

    var item: MediaItem? { index < queue.count ? store.item(queue[index]) : nil }
    var visible: [CoverCandidate] { candidates.filter { !broken.contains($0.id) } }
    var isFinished: Bool { index >= queue.count }

    func start() { load() }

    private func scheduleSearch() {
        debounce?.cancel()
        debounce = Task {
            try? await Task.sleep(for: .milliseconds(700))
            guard !Task.isCancelled else { return }
            search()
        }
    }

    func search() {
        debounce?.cancel()
        guard let item, !query.trimmingCharacters(in: .whitespaces).isEmpty else { return }
        let text = query
        searchedQuery = text
        searchTask?.cancel()
        isLoading = true
        candidates = []; broken = []; selected = nil
        searchTask = Task {
            let found = await CoverArtService.shared.candidates(for: item, query: text)
            guard !Task.isCancelled else { return }
            show(found)
        }
    }

    func markBroken(_ id: CoverCandidate.ID) {
        broken.insert(id)
        if selected == id { selected = visible.first?.id }
    }

    func apply(_ id: CoverCandidate.ID? = nil) {
        guard let id = id ?? selected, let candidate = candidates.first(where: { $0.id == id }), let item else { return }
        isApplying = true
        applyFailed = false
        Task {
            let image = await CoverArtService.shared.download(candidate)
            isApplying = false
            guard let image else { applyFailed = true; return }
            store.setArtwork(image, for: item.id)
            applied += 1
            advance()
        }
    }

    func advance() {
        index += 1
        load()
    }

    private func load() {
        searchTask?.cancel()
        candidates = []; broken = []; selected = nil; applyFailed = false
        // Skip items deleted while the picker was open.
        while index < queue.count, store.item(queue[index]) == nil { index += 1 }
        guard let item else { return }
        debounce?.cancel()
        searchedQuery = CoverArtService.defaultQuery(for: item)
        query = searchedQuery
        isLoading = true
        let task = candidatesTask(for: item)
        searchTask = Task {
            let found = await task.value
            guard !Task.isCancelled else { return }
            show(found)
            prefetchNext()
        }
    }

    private func show(_ found: [CoverCandidate]) {
        candidates = found
        isLoading = false
        selected = found.first?.id // Return accepts the best match
    }

    private func candidatesTask(for item: MediaItem) -> Task<[CoverCandidate], Never> {
        if let existing = prefetched[item.id] { return existing }
        let task = Task { await CoverArtService.shared.candidates(for: item) }
        prefetched[item.id] = task
        return task
    }

    private func prefetchNext() {
        guard index + 1 < queue.count, let next = store.item(queue[index + 1]) else { return }
        _ = candidatesTask(for: next)
    }
}

struct CoverPickerSheet: View {
    @State private var model: CoverPickerModel
    @Environment(\.dismiss) private var dismiss
    @FocusState private var focus: Focus?
    private enum Focus { case search, grid }
    // Return always means "Use Cover" (the default button); the search runs as you type.

    init(queue: [UUID]) { _model = State(initialValue: CoverPickerModel(queue: queue)) }

    var body: some View {
        VStack(spacing: 0) {
            if let item = model.item {
                header(item)
                Divider()
                results
                Divider()
                footer
            } else if model.queue.count > 1 {
                finished
            }
        }
        .frame(width: 780, height: 620)
        .defaultFocus($focus, .grid)
        .onChange(of: model.isFinished) {
            if model.isFinished && model.queue.count == 1 { dismiss() } // one item: just close
        }
        .onAppear {
            model.start()
            focus = .grid
        }
    }

    // MARK: Header

    private func header(_ item: MediaItem) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack(alignment: .center, spacing: 14) {
                ArtworkView(item: item, cornerRadius: 6)
                    .frame(width: 56, height: 56)
                VStack(alignment: .leading, spacing: 2) {
                    Text(item.displayTitle).font(.headline).lineLimit(1)
                    Text([item.artist, item.format.name, item.year.map(String.init) ?? ""]
                        .filter { !$0.isEmpty }.joined(separator: " · "))
                        .foregroundStyle(.secondary).lineLimit(1)
                }
                Spacer()
                if model.queue.count > 1 {
                    Text("\(model.index + 1) of \(model.queue.count)")
                        .font(.callout.monospacedDigit())
                        .foregroundStyle(.secondary)
                }
            }
            HStack(spacing: 8) {
                TextField("Search", text: $model.query, prompt: Text("Search for a cover"))
                    .textFieldStyle(.roundedBorder)
                    .focused($focus, equals: .search)
                    .id(model.index) // fresh field per item, starting from that item's search text

                Button("Search") { model.search() }
            }
        }
        .padding(18)
    }

    // MARK: Results

    @ViewBuilder private var results: some View {
        if model.isLoading {
            VStack(spacing: 10) {
                ProgressView()
                Text("Searching open cover databases…").foregroundStyle(.secondary)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
        } else if model.visible.isEmpty {
            ContentUnavailableView {
                Label("No Covers Found", systemImage: "photo.on.rectangle.angled")
            } description: {
                Text("Try a shorter search, or a different spelling.")
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
        } else {
            ScrollView {
                LazyVGrid(columns: [GridItem(.adaptive(minimum: 160, maximum: 200), spacing: 16, alignment: .top)], spacing: 18) {
                    ForEach(model.visible) { candidate in
                        CandidateTile(candidate: candidate, isSelected: model.selected == candidate.id) {
                            model.markBroken(candidate.id)
                        }
                        .onTapGesture(count: 2) { model.apply(candidate.id) }
                        .onTapGesture { model.selected = candidate.id; focus = .grid }
                    }
                }
                .padding(18)
                .onGeometryChange(for: Int.self) { max(1, Int(($0.size.width - 36 + 16) / (160 + 16))) } action: { columns = $0 }
            }
            .background(Color(nsColor: .controlBackgroundColor))
            .focusable()
            .focusEffectDisabled()
            .focused($focus, equals: .grid)
            .onKeyPress(keys: [.leftArrow, .rightArrow, .upArrow, .downArrow]) { press in
                moveSelection(press.key)
                return .handled
            }
        }
    }

    @State private var columns = 4

    private func moveSelection(_ key: KeyEquivalent) {
        let ids = model.visible.map(\.id)
        guard !ids.isEmpty else { return }
        let current = model.selected.flatMap { ids.firstIndex(of: $0) } ?? 0
        let next = switch key {
        case .leftArrow: current - 1
        case .rightArrow: current + 1
        case .upArrow: current - columns
        default: current + columns
        }
        model.selected = ids[min(max(next, 0), ids.count - 1)]
    }

    // MARK: Footer

    private var footer: some View {
        HStack(spacing: 10) {
            Button("Done") { dismiss() }
                .keyboardShortcut(.cancelAction)
            if model.applyFailed {
                Label("Couldn't download that cover.", systemImage: "exclamationmark.triangle.fill")
                    .foregroundStyle(.orange)
                    .font(.callout)
            } else {
                Text("Covers from MusicBrainz, Wikipedia, Wikimedia Commons and libretro.")
                    .font(.caption)
                    .foregroundStyle(.tertiary)
                    .lineLimit(1)
            }
            Spacer()
            if model.queue.count > 1 {
                Button("Skip") { model.advance() }
                    .keyboardShortcut(.rightArrow, modifiers: .command)
                    .help("Leave this one as it is (⌘→)")
            }
            Button {
                model.apply()
            } label: {
                if model.isApplying { ProgressView().controlSize(.small).frame(width: 70) }
                else { Text("Use Cover").frame(minWidth: 70) }
            }
            .keyboardShortcut(.defaultAction)
            .buttonStyle(.borderedProminent)
            .disabled(model.selected == nil || model.isApplying)
        }
        .padding(.horizontal, 18)
        .padding(.vertical, 14)
    }

    private var finished: some View {
        VStack(spacing: 14) {
            Image(systemName: "checkmark.circle.fill")
                .font(.system(size: 48))
                .foregroundStyle(.green)
            Text(model.applied == 1 ? "Added 1 cover" : "Added \(model.applied) covers")
                .font(.title2.weight(.semibold))
            Button("Done") { dismiss() }
                .keyboardShortcut(.defaultAction)
                .buttonStyle(.borderedProminent)
                .controlSize(.large)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
}

private struct CandidateTile: View {
    let candidate: CoverCandidate
    let isSelected: Bool
    let onFailure: () -> Void
    @State private var image: NSImage?

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            ZStack {
                RoundedRectangle(cornerRadius: 8, style: .continuous).fill(.quaternary.opacity(0.5))
                if let image {
                    // Whole image shown (not cropped) so you can judge what you're picking.
                    Image(nsImage: image).resizable().scaledToFit()
                        .clipShape(RoundedRectangle(cornerRadius: 4, style: .continuous))
                        .padding(4)
                } else {
                    ProgressView().controlSize(.small)
                }
            }
            .aspectRatio(1, contentMode: .fit)
            .overlay {
                RoundedRectangle(cornerRadius: 10, style: .continuous)
                    .strokeBorder(Color.accentColor, lineWidth: 3)
                    .padding(-3)
                    .opacity(isSelected ? 1 : 0)
            }
            VStack(alignment: .leading, spacing: 1) {
                Text(candidate.source).font(.caption.weight(.semibold))
                    .foregroundStyle(isSelected ? Color.accentColor : .secondary)
                Text(candidate.detail).font(.caption).lineLimit(2)
            }
            .padding(.horizontal, 2)
        }
        .contentShape(Rectangle())
        .task(id: candidate.thumbURL) {
            if let loaded = await CoverThumbnailCache.shared.load(candidate.thumbURL) {
                image = loaded
            } else {
                onFailure()
            }
        }
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(isSelected ? [.isButton, .isSelected] : .isButton)
    }
}
