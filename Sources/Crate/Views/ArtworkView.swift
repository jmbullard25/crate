import SwiftUI

/// Cover art, or a format-tinted placeholder that still tells you what the item is.
struct ArtworkView: View {
    private var store: LibraryStore { .shared }
    let item: MediaItem
    var cornerRadius: CGFloat = 8

    var body: some View {
        // The format's cover shape decides the size (square for records and CDs, tall for tapes,
        // VHS and DVDs); the image fills it from an overlay so an odd-shaped photo is cropped to it.
        Color.clear
            .aspectRatio(item.format.coverAspect, contentMode: .fit)
            .overlay {
                if let image = store.artwork(for: item) {
                    Image(nsImage: image)
                        .resizable()
                        .scaledToFill()
                } else {
                    placeholder
                }
            }
        .clipShape(RoundedRectangle(cornerRadius: cornerRadius, style: .continuous))
        .overlay {
            RoundedRectangle(cornerRadius: cornerRadius, style: .continuous)
                .strokeBorder(.primary.opacity(0.08), lineWidth: 1)
        }
        .accessibilityHidden(true)
    }

    private var placeholder: some View {
        GeometryReader { geo in
            let side = geo.size.width
            ZStack {
                LinearGradient(
                    colors: [item.format.tint.opacity(0.85), item.format.tint.opacity(0.55)],
                    startPoint: .topLeading, endPoint: .bottomTrailing
                )
                Image(systemName: item.format.symbol)
                    .font(.system(size: side * 0.32, weight: .light))
                    .foregroundStyle(.white.opacity(0.9))
                if side > 80 { // too small to read in list thumbnails
                    VStack(alignment: .leading, spacing: 1) {
                        Spacer()
                        Text(item.format.name.uppercased())
                            .font(.system(size: max(9, side * 0.055), weight: .semibold))
                            .tracking(0.6)
                            .foregroundStyle(.white.opacity(0.85))
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(side * 0.07)
                }
            }
        }
    }
}
