import SwiftUI

struct CollectionTableView: View {
    let items: [MediaItem]
    @Binding var selection: Set<UUID>
    @Binding var sortOrder: [KeyPathComparator<MediaItem>]
    let onDelete: (Set<UUID>) -> Void

    var body: some View {
        Table(items, selection: $selection, sortOrder: $sortOrder) {
            TableColumn("") { item in
                ArtworkView(item: item, cornerRadius: 3)
                    .frame(width: 28, height: 28)
            }
            .width(32)

            TableColumn("Title", value: \.sortTitle) { item in
                HStack(spacing: 5) {
                    Text(item.displayTitle).fontWeight(.medium)
                    if item.isFavorite {
                        Image(systemName: "heart.fill").font(.caption2).foregroundStyle(.pink)
                    }
                }
            }
            .width(min: 140, ideal: 200)

            TableColumn("Artist", value: \.sortArtist) { Text($0.artist) }
                .width(min: 100, ideal: 150)

            TableColumn("Format", value: \.formatName) { item in
                Label(item.format.name, systemImage: item.format.symbol)
                    .labelStyle(TintedIconLabelStyle(tint: item.format.tint))
            }
            .width(min: 80, ideal: 110)

            TableColumn("Year", value: \.sortYear) { item in
                Text(item.year.map(String.init) ?? "").monospacedDigit()
            }
            .width(min: 44, ideal: 54)

            TableColumn("Label", value: \.label) { Text($0.label) }
                .width(min: 80, ideal: 130)

            TableColumn("Condition", value: \.condition.short) { item in
                Text(item.condition == .unknown ? "" : item.condition.short)
            }
            .width(min: 60, ideal: 70)

            TableColumn("Shelf", value: \.location) { Text($0.location) }
                .width(min: 70, ideal: 110)

            TableColumn("Added", value: \.dateAdded) { item in
                Text(item.dateAdded, format: .dateTime.day().month(.abbreviated).year())
                    .foregroundStyle(.secondary)
            }
            .width(min: 80, ideal: 100)
        }
        .tableStyle(.inset(alternatesRowBackgrounds: true))
    }
}

struct TintedIconLabelStyle: LabelStyle {
    let tint: Color
    func makeBody(configuration: Configuration) -> some View {
        HStack(spacing: 5) {
            configuration.icon.foregroundStyle(tint).frame(width: 16)
            configuration.title
        }
    }
}
