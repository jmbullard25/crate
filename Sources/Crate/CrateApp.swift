import AppKit
import SwiftUI
import UniformTypeIdentifiers

enum ViewMode: String { case grid, list }

/// Window-level UI state that menu commands also need to reach.
@MainActor
@Observable
final class UIState {
    var isAddingItem = false
    var isExporting = false
    var showInspector = true
    var viewMode: ViewMode = .grid
}

final class AppDelegate: NSObject, NSApplicationDelegate {
    var onTerminate: (() -> Void)?
    func applicationDidFinishLaunching(_ notification: Notification) {
        // Launched as a bare SwiftPM binary we still want a proper Dock icon and focus.
        NSApp.setActivationPolicy(.regular)
        NSApp.activate()

        // Debug aid: CRATE_SNAPSHOT=/path/to/file.png renders the window to a PNG after launch.
        if let path = ProcessInfo.processInfo.environment["CRATE_SNAPSHOT"] {
            DispatchQueue.main.asyncAfter(deadline: .now() + 2.5) { Self.snapshot(to: path) }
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
    @State private var store = LibraryStore()
    @State private var ui = UIState()

    var body: some Scene {
        Window("Crate", id: "main") {
            ContentView()
                .environment(store)
                .environment(ui)
                .frame(minWidth: 860, minHeight: 520)
                .onAppear {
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
            }
            CommandGroup(replacing: .importExport) {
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
