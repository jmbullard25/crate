import SwiftUI

/// Fast entry: just the essentials. Everything else lives in the inspector, one click away.
struct AddItemSheet: View {
    @Environment(LibraryStore.self) private var store
    @Environment(\.dismiss) private var dismiss

    let defaultFormat: MediaFormat
    let addToWishlist: Bool
    let onAdded: (UUID) -> Void

    @State private var format: MediaFormat = .vinyl
    @State private var title = ""
    @State private var artist = ""
    @State private var year = ""
    @State private var wishlist = false
    @State private var lastAdded: String?
    @FocusState private var titleFocused: Bool

    private var canAdd: Bool { !title.trimmingCharacters(in: .whitespaces).isEmpty }

    var body: some View {
        VStack(alignment: .leading, spacing: 18) {
            Text("Add to Collection")
                .font(.title2.weight(.semibold))

            FormatPicker(selection: $format)

            Form {
                TextField("Title", text: $title, prompt: Text("Required"))
                    .focused($titleFocused)
                TextField(format.isVideo ? "Director / Studio" : "Artist", text: $artist)
                    .textInputSuggestions {
                        let matches = store.suggestions(for: \.artist)
                            .filter { artist.isEmpty || ($0.localizedCaseInsensitiveContains(artist) && $0 != artist) }
                            .prefix(8)
                        ForEach(Array(matches), id: \.self) { Text($0).textInputCompletion($0) }
                    }
                TextField("Year", text: $year, prompt: Text("Optional"))
                    .onChange(of: year) { year = String(year.filter(\.isNumber).prefix(4)) }
                Toggle("Add to Wishlist (I don't own this yet)", isOn: $wishlist)
            }
            .formStyle(.columns)

            HStack {
                if let lastAdded {
                    Label("Added “\(lastAdded)”", systemImage: "checkmark.circle.fill")
                        .foregroundStyle(.green)
                        .font(.callout)
                        .transition(.opacity.combined(with: .move(edge: .leading)))
                        .lineLimit(1)
                }
                Spacer()
                Button("Cancel", role: .cancel) { dismiss() }
                    .keyboardShortcut(.cancelAction)
                Button("Add Another") { add(keepOpen: true) }
                    .keyboardShortcut(.return, modifiers: .option)
                    .disabled(!canAdd)
                    .help("Add and start the next one (⌥↩)")
                Button("Add") { add(keepOpen: false) }
                    .keyboardShortcut(.defaultAction)
                    .disabled(!canAdd)
            }
        }
        .padding(24)
        .frame(width: 520)
        .onAppear {
            format = defaultFormat
            wishlist = addToWishlist
            titleFocused = true
        }
    }

    private func add(keepOpen: Bool) {
        guard canAdd else { return }
        var item = MediaItem(
            title: title.trimmingCharacters(in: .whitespaces),
            artist: artist.trimmingCharacters(in: .whitespaces),
            format: format,
            year: Int(year)
        )
        item.isWishlist = wishlist
        store.add(item)
        onAdded(item.id)

        if keepOpen {
            withAnimation(.spring(duration: 0.3, bounce: 0)) { lastAdded = item.title }
            title = ""
            year = ""
            // Keep artist & format: adding several records by one artist is the common case.
            titleFocused = true
        } else {
            dismiss()
        }
    }
}

private struct FormatPicker: View {
    @Binding var selection: MediaFormat
    private let columns = Array(repeating: GridItem(.flexible(), spacing: 8), count: 4)

    var body: some View {
        LazyVGrid(columns: columns, spacing: 8) {
            ForEach(MediaFormat.allCases) { format in
                FormatTile(format: format, isSelected: selection == format) { selection = format }
            }
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel("Format")
    }
}

private struct FormatTile: View {
    let format: MediaFormat
    let isSelected: Bool
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            VStack(spacing: 5) {
                Image(systemName: format.symbol)
                    .font(.system(size: 18, weight: .regular))
                    .foregroundStyle(isSelected ? .white : format.tint)
                Text(format.name)
                    .font(.system(size: 11, weight: .medium))
                    .foregroundStyle(isSelected ? .white : .primary)
                    .lineLimit(1)
                    .minimumScaleFactor(0.8)
            }
            .frame(maxWidth: .infinity, minHeight: 52)
            .background {
                RoundedRectangle(cornerRadius: 9, style: .continuous)
                    .fill(isSelected ? AnyShapeStyle(format.tint.gradient) : AnyShapeStyle(.quaternary.opacity(0.6)))
            }
            .contentShape(RoundedRectangle(cornerRadius: 9, style: .continuous))
        }
        .buttonStyle(PressableStyle())
        .accessibilityAddTraits(isSelected ? .isSelected : [])
        .animation(.spring(duration: 0.25, bounce: 0), value: isSelected)
    }
}

/// Feedback on press-down, not release.
struct PressableStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .scaleEffect(configuration.isPressed ? 0.95 : 1)
            .animation(.spring(duration: 0.15, bounce: 0), value: configuration.isPressed)
    }
}
