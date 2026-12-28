import AppKit
import SwiftUI

struct CoverGridView: View {
    private var store: LibraryStore { .shared }
    private var ui: UIState { .shared }
    let items: [MediaItem]
    @Binding var selection: Set<UUID>
    let onDelete: (Set<UUID>) -> Void

    @State private var anchor: UUID?
    @State private var columnCount = 1
    @FocusState private var focused: Bool

    private let minCard: CGFloat = 150
    private let spacing: CGFloat = 22

    var body: some View {
        ScrollViewReader { proxy in
            ScrollView {
                LazyVGrid(columns: [GridItem(.adaptive(minimum: minCard, maximum: 220), spacing: spacing, alignment: .top)],
                          alignment: .leading, spacing: spacing + 6) {
                    ForEach(items) { item in
                        CoverCard(item: item, isSelected: selection.contains(item.id))
                            .id(item.id)
                            .onTapGesture { click(item) }
                            .contextMenu {
                                ItemContextMenu(ids: selection.contains(item.id) ? selection : [item.id],
                                                selection: $selection, onDelete: onDelete)
                            }
                    }
                }
                .padding(24)
                .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { width in
                    let usable = width - 48
                    columnCount = max(1, Int((usable + spacing) / (minCard + spacing)))
                }
            }
            .contentShape(Rectangle())
            .onTapGesture { selection.removeAll() } // click empty space to deselect
            .focusable()
            .focusEffectDisabled()
            .focused($focused)
            .onAppear { focused = true }
            .onKeyPress(keys: [.leftArrow, .rightArrow, .upArrow, .downArrow]) { press in
                moveSelection(press.key)
                if let id = anchor { withAnimation(.smooth(duration: 0.25)) { proxy.scrollTo(id) } }
                return .handled
            }
            .onKeyPress(.space) {
                ui.showInspector.toggle()
                return .handled
            }
        }
    }

    // Finder-style clicking: plain click selects, ⌘ toggles, ⇧ extends, double-click opens details.
    private func click(_ item: MediaItem) {
        focused = true
        let event = NSApp.currentEvent
        let flags = event?.modifierFlags ?? []
        if flags.contains(.command) {
            if selection.contains(item.id) { selection.remove(item.id) } else { selection.insert(item.id) }
            anchor = item.id
        } else if flags.contains(.shift), let anchor, let a = index(of: anchor), let b = index(of: item.id) {
            selection = Set(items[min(a, b)...max(a, b)].map(\.id))
        } else {
            selection = [item.id]
            anchor = item.id
        }
        if (event?.clickCount ?? 1) >= 2 { ui.showInspector = true }
    }

    private func index(of id: UUID) -> Int? { items.firstIndex { $0.id == id } }

    private func moveSelection(_ key: KeyEquivalent) {
        guard !items.isEmpty else { return }
        let current = anchor.flatMap(index(of:)) ?? -1
        var next: Int
        switch key {
        case .leftArrow: next = current - 1
        case .rightArrow: next = current + 1
        case .upArrow: next = current - columnCount
        default: next = current < 0 ? 0 : current + columnCount
        }
        next = min(max(next, 0), items.count - 1)
        anchor = items[next].id
        selection = [items[next].id]
    }
}

private struct CoverCard: View {
    let item: MediaItem
    let isSelected: Bool
    @State private var hovering = false

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            // Every card gets a square slot so rows and titles line up; tall covers stand in it
            // bottom-left, like cases on a shelf.
            Color.clear
                .aspectRatio(1, contentMode: .fit)
                .overlay(alignment: .bottomLeading) {
                    ArtworkView(item: item)
                        .shadow(color: .black.opacity(hovering ? 0.22 : 0.12), radius: hovering ? 10 : 4, y: hovering ? 5 : 2)
                        .overlay {
                            RoundedRectangle(cornerRadius: 10, style: .continuous)
                                .strokeBorder(Color.accentColor, lineWidth: 3)
                                .padding(-4)
                                .opacity(isSelected ? 1 : 0)
                        }
                        .overlay(alignment: .topTrailing) { badges }
                        .scaleEffect(hovering ? 1.015 : 1, anchor: .bottom)
                }

            VStack(alignment: .leading, spacing: 2) {
                Text(item.displayTitle)
                    .font(.system(size: 13, weight: .semibold))
                    .lineLimit(1)
                Text(subtitle)
                    .font(.system(size: 12))
                    .foregroundStyle(.secondary)
                    .lineLimit(1)
            }
            .padding(.horizontal, 2)
        }
        .contentShape(Rectangle())
        .onHover { h in withAnimation(.spring(duration: 0.3, bounce: 0)) { hovering = h } }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(item.displayTitle), \(item.artist), \(item.format.name)")
        .accessibilityAddTraits(isSelected ? [.isSelected, .isButton] : .isButton)
    }

    private var subtitle: String {
        [item.artist.isEmpty ? nil : item.artist, item.year.map(String.init)]
            .compactMap { $0 }.joined(separator: " · ")
            .ifEmpty(item.format.name)
    }

    @ViewBuilder private var badges: some View {
        if item.isFavorite {
            Image(systemName: "heart.fill")
                .font(.system(size: 11, weight: .semibold))
                .foregroundStyle(.white)
                .padding(6)
                .background(.pink.gradient, in: Circle())
                .shadow(radius: 2)
                .padding(7)
        }
    }
}

extension String {
    func ifEmpty(_ fallback: String) -> String { isEmpty ? fallback : self }
}
