import SwiftUI
import UniformTypeIdentifiers

struct ContentView: View {
    private var store: LibraryStore { .shared }
    private var ui: UIState { .shared }
    @Environment(\.undoManager) private var undoManager

    @State private var sidebar: SidebarItem? = .all
    @State private var selection = Set<UUID>()
    @State private var query = ""
    @State private var importResult: LibraryStore.ImportSummary?
    @State private var sortOrder = [KeyPathComparator(\MediaItem.sortArtist), KeyPathComparator(\MediaItem.sortTitle)]

    private var section: SidebarItem { sidebar ?? .all }

    private var visibleItems: [MediaItem] {
        store.items(in: section, matching: query).sorted(using: sortOrder)
    }

    var body: some View {
        @Bindable var ui = ui
        NavigationSplitView {
            SidebarView(selection: $sidebar)
                .navigationSplitViewColumnWidth(min: 190, ideal: 220, max: 300)
        } detail: {
            collection
                .navigationTitle(section.title)
                .navigationSubtitle(subtitle)
                .searchable(text: $query, placement: .toolbar, prompt: "Title, artist, label, shelf…")
                .toolbar { toolbar }
                .inspector(isPresented: $ui.showInspector) {
                    InspectorView(selection: selection)
                        .inspectorColumnWidth(min: 280, ideal: 320, max: 420)
                }
        }
        .sheet(isPresented: $ui.isAddingItem) {
            AddItemSheet(defaultFormat: defaultFormatForNewItems, addToWishlist: section == .wishlist) { newID in
                selection = [newID]
            }
        }
        .fileExporter(isPresented: $ui.isExporting, document: ui.isExporting ? CSVDocument(text: store.exportCSV()) : nil,
                      contentType: .commaSeparatedText, defaultFilename: "Crate Collection") { _ in }
        .fileImporter(isPresented: $ui.isImporting, allowedContentTypes: [.commaSeparatedText, .plainText]) { result in
            if case .success(let url) = result { ui.pendingImport = url }
        }
        .onChange(of: ui.pendingImport, initial: true) {
            guard let url = ui.pendingImport else { return }
            ui.pendingImport = nil
            importResult = store.importCollection(from: url, undoManager: undoManager)
            if let result = importResult, result.added > 0 { sidebar = result.isWishlist ? .wishlist : .all }
        }
        .alert(importResult?.title ?? "", isPresented: Binding(get: { importResult != nil }, set: { if !$0 { importResult = nil } })) {
            Button("OK") {}
        } message: {
            Text(importResult?.message ?? "")
        }
        .alert("Library Problem", isPresented: Binding(get: { store.loadError != nil }, set: { if !$0 { store.loadError = nil } })) {
            Button("OK") {}
        } message: {
            Text(store.loadError ?? "")
        }
        .sheet(isPresented: Binding(get: { !ui.coverQueue.isEmpty }, set: { if !$0 { ui.coverQueue = [] } })) {
            CoverPickerSheet(queue: ui.coverQueue)
        }
        .onChange(of: sidebar) { selection.removeAll() }
        .onChange(of: selection, initial: true) { ui.selection = selection }
        .onAppear {
            // Debug aid for snapshots: CRATE_DEBUG_SELECT=1 selects the first item; CRATE_DEBUG_LIST=1 opens list view.
            let env = ProcessInfo.processInfo.environment
            if env["CRATE_DEBUG_SELECT"] != nil, let first = visibleItems.first { selection = [first.id] }
            if env["CRATE_DEBUG_LIST"] != nil { ui.viewMode = .list }
            if env["CRATE_DEBUG_ADD"] != nil { ui.isAddingItem = true }
            if env["CRATE_DEBUG_COVERS"] != nil, let first = visibleItems.first { ui.findCoverArt(for: [first.id]) }
        }
        .background {
            // ⌘L toggles favorite on the current selection, mirroring Music's "Love".
            Button("Toggle Favorite") {
                let items = selection.compactMap(store.item)
                let makeFavorite = !items.allSatisfy(\.isFavorite)
                store.modify(selection) { $0.isFavorite = makeFavorite }
            }
            .keyboardShortcut("l")
            .disabled(selection.isEmpty)
            .opacity(0)
            .accessibilityHidden(true)
        }
    }

    // MARK: Collection

    @ViewBuilder private var collection: some View {
        let items = visibleItems
        if items.isEmpty {
            emptyState
        } else {
            Group {
                switch ui.viewMode {
                case .grid: CoverGridView(items: items, selection: $selection, onDelete: delete)
                case .list: CollectionTableView(items: items, selection: $selection, sortOrder: $sortOrder, onDelete: delete)
                }
            }
            .onDeleteCommand { delete(selection) }
            .contextMenu(forSelectionType: UUID.self) { ids in
                ItemContextMenu(ids: ids, selection: $selection, onDelete: delete)
            }
        }
    }

    @ViewBuilder private var emptyState: some View {
        if !query.isEmpty {
            ContentUnavailableView.search(text: query)
        } else if store.items.isEmpty {
            ContentUnavailableView {
                Label("Start Your Collection", systemImage: "record.circle")
            } description: {
                Text("Add records, tapes, discs and videos you own — or want to own.")
            } actions: {
                Button("Add First Item") { ui.isAddingItem = true }
                    .buttonStyle(.borderedProminent)
                    .controlSize(.large)
            }
        } else {
            ContentUnavailableView {
                Label("Nothing Here Yet", systemImage: emptySymbol)
            } description: {
                Text(emptyMessage)
            }
        }
    }

    private var emptySymbol: String {
        switch section {
        case .favorites: "heart"
        case .wishlist: "sparkles"
        case .recent: "clock"
        default: "tray"
        }
    }

    private var emptyMessage: String {
        switch section {
        case .favorites: "Press ⌘L or click the heart on any item to add it here."
        case .wishlist: "Keep track of things you're hunting for. Press ⌘N to add one."
        case .recent: "Items you add in the last 30 days appear here."
        default: "Nothing matches this section."
        }
    }

    private var subtitle: String {
        let n = visibleItems.count
        let base = n == 1 ? "1 item" : "\(n) items"
        return selection.count > 1 ? "\(selection.count) of \(base) selected" : base
    }

    private var defaultFormatForNewItems: MediaFormat {
        if case .format(let f) = section { return f }
        return .vinyl
    }

    // MARK: Toolbar

    @ToolbarContentBuilder private var toolbar: some ToolbarContent {
        @Bindable var ui = ui
        ToolbarItem(placement: .navigation) {
            Button { ui.isAddingItem = true } label: { Label("Add Item", systemImage: "plus") }
                .help("Add Item (⌘N)")
        }
        ToolbarItemGroup(placement: .primaryAction) {
            Picker("View", selection: $ui.viewMode) {
                Label("Covers", systemImage: "square.grid.2x2").tag(ViewMode.grid)
                Label("List", systemImage: "list.bullet").tag(ViewMode.list)
            }
            .pickerStyle(.segmented)
            .help("Switch between covers and list (⌘1 / ⌘2)")

            Menu {
                Picker("Sort By", selection: sortBinding) {
                    Text("Artist").tag(SortKey.artist)
                    Text("Title").tag(SortKey.title)
                    Text("Year").tag(SortKey.year)
                    Text("Format").tag(SortKey.format)
                    Text("Date Added").tag(SortKey.dateAdded)
                }
                .pickerStyle(.inline)
            } label: {
                Label("Sort", systemImage: "arrow.up.arrow.down")
            }
            .help("Sort")

            Button { ui.showInspector.toggle() } label: { Label("Inspector", systemImage: "sidebar.right") }
                .help("Show or hide details (⌥⌘I)")
        }
    }

    private enum SortKey { case artist, title, year, format, dateAdded }

    private var sortBinding: Binding<SortKey> {
        Binding {
            switch sortOrder.first?.keyPath {
            case \MediaItem.sortTitle: .title
            case \MediaItem.sortYear: .year
            case \MediaItem.formatName: .format
            case \MediaItem.dateAdded: .dateAdded
            default: .artist
            }
        } set: { key in
            switch key {
            case .artist: sortOrder = [KeyPathComparator(\.sortArtist), KeyPathComparator(\.sortTitle)]
            case .title: sortOrder = [KeyPathComparator(\.sortTitle)]
            case .year: sortOrder = [KeyPathComparator(\.sortYear), KeyPathComparator(\.sortArtist)]
            case .format: sortOrder = [KeyPathComparator(\.formatName), KeyPathComparator(\.sortArtist)]
            case .dateAdded: sortOrder = [KeyPathComparator(\.dateAdded, order: .reverse)]
            }
        }
    }

    private func delete(_ ids: Set<UUID>) {
        store.delete(ids, undoManager: undoManager)
        selection.subtract(ids)
    }
}

// MARK: - Context menu (shared by grid and list)

struct ItemContextMenu: View {
    private var store: LibraryStore { .shared }
    let ids: Set<UUID>
    @Binding var selection: Set<UUID>
    let onDelete: (Set<UUID>) -> Void

    var body: some View {
        if !ids.isEmpty {
            let items = ids.compactMap(store.item)
            let allFavorite = items.allSatisfy(\.isFavorite)
            let allWishlist = items.allSatisfy(\.isWishlist)

            Button(allFavorite ? "Remove from Favorites" : "Add to Favorites") {
                store.modify(ids) { $0.isFavorite = !allFavorite }
            }
            Button(allWishlist ? "Mark as Owned" : "Move to Wishlist") {
                store.modify(ids) { $0.isWishlist = !allWishlist }
            }
            Button(ids.count == 1 ? "Find Cover Art…" : "Find Cover Art for \(ids.count) Items…") {
                UIState.shared.findCoverArt(for: ids)
            }
            if ids.count == 1, let id = ids.first {
                Button("Duplicate") {
                    if let new = store.duplicate(id) { selection = [new] }
                }
            }
            Divider()
            Button(ids.count == 1 ? "Delete" : "Delete \(ids.count) Items", role: .destructive) { onDelete(ids) }
        }
    }
}

struct CSVDocument: FileDocument {
    static var readableContentTypes: [UTType] { [.commaSeparatedText] }
    var text: String
    init(text: String) { self.text = text }
    init(configuration: ReadConfiguration) throws { text = "" }
    func fileWrapper(configuration: WriteConfiguration) throws -> FileWrapper {
        FileWrapper(regularFileWithContents: Data(text.utf8))
    }
}
