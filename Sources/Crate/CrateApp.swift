import AppKit
import SwiftUI
import UniformTypeIdentifiers

enum ViewMode: String { case grid, list }

/// Window-level UI state that menu commands also need to reach.
@MainActor
@Observable
final class UIState {
    static let shared = UIState()
    var isAddingItem = false
    var isExporting = false
    var isImporting = false
    /// A CSV handed to the app (menu, Finder "Open With", or dropped on the Dock icon) waiting to be imported.
    var pendingImport: URL?
    var showInspector = true
    var viewMode: ViewMode = .grid
    /// Mirrors the window's selection so menu commands can act on it.
    var selection = Set<UUID>()
    /// Items waiting in the cover picker; non-empty while it is open.
    var coverQueue: [UUID] = []

    /// Opens the cover picker for these items, in library order.
    func findCoverArt(for ids: Set<UUID>) {
        coverQueue = LibraryStore.shared.orderedForCoverSearch(ids)
    }

    func findMissingCoverArt() {
        coverQueue = LibraryStore.shared.orderedForCoverSearch(Set(LibraryStore.shared.items.filter { !$0.hasArtwork }.map(\.id)))
    }
}

final class AppDelegate: NSObject, NSApplicationDelegate {
    var onTerminate: (() -> Void)?
    /// Files opened before the window is ready are buffered until it is.
    var pendingURLs: [URL] = []
    var onOpen: (([URL]) -> Void)? {
        didSet { if let onOpen, !pendingURLs.isEmpty { onOpen(pendingURLs); pendingURLs = [] } }
    }

    func application(_ application: NSApplication, open urls: [URL]) {
        if let onOpen { onOpen(urls) } else { pendingURLs += urls }
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        // Launched as a bare SwiftPM binary we still want a proper Dock icon and focus.
        NSApp.setActivationPolicy(.regular)
        // Snapshot runs stay in the background so they never take the keyboard from another app.
        if ProcessInfo.processInfo.environment["CRATE_SNAPSHOT"] == nil { NSApp.activate() }

        // Debug aid: CRATE_SNAPSHOT=/path/to/file.png renders the window to a PNG after launch.
        if let path = ProcessInfo.processInfo.environment["CRATE_SNAPSHOT"] {
            let delay = Double(ProcessInfo.processInfo.environment["CRATE_SNAPSHOT_DELAY"] ?? "") ?? 2.5
            DispatchQueue.main.asyncAfter(deadline: .now() + delay) { Self.snapshot(to: path) }
        }
    }

    static func snapshot(to path: String) {
        guard let view = (NSApp.windows.first { $0.isSheet && $0.isVisible } ?? NSApp.windows.first(where: \.isVisible))?.contentView?.superview,
              let rep = view.bitmapImageRepForCachingDisplay(in: view.bounds) else { return }
        view.cacheDisplay(in: view.bounds, to: rep)
        try? rep.representation(using: .png, properties: [:])?.write(to: URL(fileURLWithPath: path))
    }
    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }
    func applicationWillTerminate(_ notification: Notification) { onTerminate?() }
}

@main
struct CrateApp: App {
    @NSApplicationDelegateAdaptor(AppDelegate.self) private var appDelegate
    // Shared directly rather than through the SwiftUI environment: views hosted outside the main
    // window's hierarchy (e.g. while an AppKit pop-up menu is open) can't see environment objects,
    // and a missing @Environment object is a hard crash.
    private var store: LibraryStore { .shared }
    private var ui: UIState { .shared }

    var body: some Scene {
        Window("Crate", id: "main") {
            ContentView()
                .frame(minWidth: 860, minHeight: 520)
                .onAppear {
                    appDelegate.onOpen = { [ui] urls in
                        MainActor.assumeIsolated {
                            if let csv = urls.first(where: { $0.pathExtension.lowercased() == "csv" }) { ui.pendingImport = csv }
                        }
                    }
                    appDelegate.onTerminate = { [store] in
                        MainActor.assumeIsolated {
                            store.saveNow()
                            store.pruneOrphanedArtwork()
                        }
                    }
                }
        }
        .defaultSize(width: 1180, height: 760)
        .commands {
            CommandGroup(replacing: .newItem) {
                Button("New Item…") { ui.isAddingItem = true }
                    .keyboardShortcut("n")
                Divider()
                Button(ui.selection.count > 1 ? "Find Cover Art for \(ui.selection.count) Items…" : "Find Cover Art…") {
                    ui.findCoverArt(for: ui.selection)
                }
                .keyboardShortcut("k", modifiers: [.command, .shift])
                .disabled(ui.selection.isEmpty)
                Button("Find Missing Cover Art…") { ui.findMissingCoverArt() }
                    .disabled(!store.items.contains { !$0.hasArtwork })
            }
            CommandGroup(replacing: .importExport) {
                Button("Import Collection…") { ui.isImporting = true }
                    .keyboardShortcut("i", modifiers: [.command, .shift])
                Button("Export Collection as CSV…") { ui.isExporting = true }
                    .keyboardShortcut("e", modifiers: [.command, .shift])
                Button("Show Library in Finder") {
                    NSWorkspace.shared.activateFileViewerSelecting([store.libraryFolder])
                }
            }
            CommandGroup(before: .toolbar) {
                Picker("View As", selection: Binding(get: { ui.viewMode }, set: { ui.viewMode = $0 })) {
                    Text("Covers").tag(ViewMode.grid).keyboardShortcut("1")
                    Text("List").tag(ViewMode.list).keyboardShortcut("2")
                }
                .pickerStyle(.inline)
                Button(ui.showInspector ? "Hide Inspector" : "Show Inspector") { ui.showInspector.toggle() }
                    .keyboardShortcut("i", modifiers: [.command, .option])
                Divider()
            }
        }
    }
}
