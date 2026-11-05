import SwiftUI

struct SidebarView: View {
    @Environment(LibraryStore.self) private var store
    @Binding var selection: SidebarItem?

    var body: some View {
        List(selection: $selection) {
            Section("Library") {
                row(.all, symbol: "square.stack", tint: .accentColor)
                row(.recent, symbol: "clock", tint: .accentColor)
                row(.favorites, symbol: "heart", tint: .pink)
                row(.wishlist, symbol: "sparkles", tint: .orange)
            }

            if !store.formatsInUse.isEmpty {
                Section("Formats") {
                    ForEach(store.formatsInUse) { format in
                        row(.format(format), symbol: format.symbol, tint: format.tint)
                    }
                }
            }

            if !store.locations.isEmpty {
                Section("Shelves") {
                    ForEach(store.locations, id: \.self) { location in
                        row(.location(location), symbol: "books.vertical", tint: .secondary)
                    }
                }
            }
        }
        .listStyle(.sidebar)
    }

    private func row(_ item: SidebarItem, symbol: String, tint: Color) -> some View {
        Label {
            Text(item.title)
        } icon: {
            Image(systemName: symbol)
                .resizable()
                .scaledToFit()
                .foregroundStyle(tint)
                .frame(width: 17, height: 15) // wide symbols (tapes) shouldn't push the text out of line
        }
        .badge(store.count(for: item))
        .tag(item)
    }
}
