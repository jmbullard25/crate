import SwiftUI

// MARK: - Format

enum MediaFormat: String, Codable, CaseIterable, Identifiable {
    case vinyl, cassette, cd, eightTrack, reelToReel, miniDisc, vhs, dvd, bluRay, laserDisc, videoGame, gameHardware, other

    var id: String { rawValue }

    var name: String {
        switch self {
        case .vinyl: "Vinyl"
        case .cassette: "Cassette"
        case .cd: "CD"
        case .eightTrack: "8-Track"
        case .reelToReel: "Reel-to-Reel"
        case .miniDisc: "MiniDisc"
        case .vhs: "VHS"
        case .dvd: "DVD"
        case .bluRay: "Blu-ray"
        case .laserDisc: "LaserDisc"
        case .videoGame: "Video Game"
        case .gameHardware: "Hardware"
        case .other: "Other"
        }
    }

    var symbol: String {
        switch self {
        case .vinyl: "record.circle"
        case .cassette, .eightTrack, .reelToReel: "recordingtape"
        case .cd, .miniDisc: "opticaldisc"
        case .vhs: "film"
        case .dvd, .bluRay, .laserDisc: "play.rectangle"
        case .videoGame: "gamecontroller"
        case .gameHardware: "arcade.stick.console"
        case .other: "shippingbox"
        }
    }

    /// Each format family gets its own hue so the grid reads at a glance.
    var tint: Color {
        switch self {
        case .vinyl: Color(red: 0.86, green: 0.33, blue: 0.27)
        case .cassette: Color(red: 0.93, green: 0.60, blue: 0.20)
        case .cd: Color(red: 0.30, green: 0.56, blue: 0.86)
        case .eightTrack: Color(red: 0.70, green: 0.48, blue: 0.30)
        case .reelToReel: Color(red: 0.55, green: 0.45, blue: 0.38)
        case .miniDisc: Color(red: 0.36, green: 0.70, blue: 0.75)
        case .vhs: Color(red: 0.42, green: 0.40, blue: 0.80)
        case .dvd: Color(red: 0.58, green: 0.38, blue: 0.78)
        case .bluRay: Color(red: 0.20, green: 0.45, blue: 0.85)
        case .laserDisc: Color(red: 0.75, green: 0.62, blue: 0.25)
        case .videoGame: Color(red: 0.24, green: 0.66, blue: 0.45)
        case .gameHardware: Color(red: 0.40, green: 0.47, blue: 0.55)
        case .other: Color.gray
        }
    }

    /// The cover's width ÷ height: tape J-cards, VHS sleeves and DVD/Blu-ray cases are tall; the rest are square.
    var coverAspect: CGFloat {
        switch self {
        case .cassette: 0.64
        case .vhs: 0.56
        case .dvd: 0.71
        case .bluRay: 0.79
        default: 1
        }
    }

    /// Music vs. video — used to pick friendlier field labels ("Artist" vs "Director").
    var isVideo: Bool { [.vhs, .dvd, .bluRay, .laserDisc].contains(self) }
    var isGame: Bool { self == .videoGame || self == .gameHardware }

    /// What the "artist" field means for this kind of item.
    var creatorLabel: String { isGame ? "Platform" : isVideo ? "Director / Studio" : "Artist" }
}

// MARK: - Condition (Goldmine-style grading)

enum MediaCondition: String, Codable, CaseIterable, Identifiable {
    case unknown, mint, nearMint, veryGoodPlus, veryGood, goodPlus, good, fair, poor
    var id: String { rawValue }

    var name: String {
        switch self {
        case .unknown: "Not Graded"
        case .mint: "Mint (M)"
        case .nearMint: "Near Mint (NM)"
        case .veryGoodPlus: "Very Good Plus (VG+)"
        case .veryGood: "Very Good (VG)"
        case .goodPlus: "Good Plus (G+)"
        case .good: "Good (G)"
        case .fair: "Fair (F)"
        case .poor: "Poor (P)"
        }
    }

    var short: String {
        switch self {
        case .unknown: "—"
        case .mint: "M"
        case .nearMint: "NM"
        case .veryGoodPlus: "VG+"
        case .veryGood: "VG"
        case .goodPlus: "G+"
        case .good: "G"
        case .fair: "F"
        case .poor: "P"
        }
    }
}

// MARK: - Item

struct MediaItem: Identifiable, Codable, Hashable {
    var id = UUID()
    var title: String = ""
    var artist: String = ""
    var format: MediaFormat = .vinyl
    var year: Int?
    var label: String = ""
    var catalogNumber: String = ""
    var barcode: String = ""
    var genre: String = ""
    var condition: MediaCondition = .unknown
    var sleeveCondition: MediaCondition = .unknown
    var discogsID: Int?
    var location: String = ""
    var notes: String = ""
    var rating: Int = 0
    var isFavorite = false
    var isWishlist = false
    var hasArtwork = false
    var dateAdded = Date()

    init(title: String = "", artist: String = "", format: MediaFormat = .vinyl, year: Int? = nil) {
        self.title = title
        self.artist = artist
        self.format = format
        self.year = year
    }

    // Decode leniently so older library files keep opening as fields are added.
    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        id = try c.decodeIfPresent(UUID.self, forKey: .id) ?? UUID()
        title = try c.decodeIfPresent(String.self, forKey: .title) ?? ""
        artist = try c.decodeIfPresent(String.self, forKey: .artist) ?? ""
        format = (try? c.decodeIfPresent(MediaFormat.self, forKey: .format)) ?? .other
        year = try c.decodeIfPresent(Int.self, forKey: .year)
        label = try c.decodeIfPresent(String.self, forKey: .label) ?? ""
        catalogNumber = try c.decodeIfPresent(String.self, forKey: .catalogNumber) ?? ""
        barcode = try c.decodeIfPresent(String.self, forKey: .barcode) ?? ""
        genre = try c.decodeIfPresent(String.self, forKey: .genre) ?? ""
        condition = (try? c.decodeIfPresent(MediaCondition.self, forKey: .condition)) ?? .unknown
        sleeveCondition = (try? c.decodeIfPresent(MediaCondition.self, forKey: .sleeveCondition)) ?? .unknown
        discogsID = try c.decodeIfPresent(Int.self, forKey: .discogsID)
        location = try c.decodeIfPresent(String.self, forKey: .location) ?? ""
        notes = try c.decodeIfPresent(String.self, forKey: .notes) ?? ""
        rating = try c.decodeIfPresent(Int.self, forKey: .rating) ?? 0
        isFavorite = try c.decodeIfPresent(Bool.self, forKey: .isFavorite) ?? false
        isWishlist = try c.decodeIfPresent(Bool.self, forKey: .isWishlist) ?? false
        hasArtwork = try c.decodeIfPresent(Bool.self, forKey: .hasArtwork) ?? false
        dateAdded = try c.decodeIfPresent(Date.self, forKey: .dateAdded) ?? Date()
    }

    // Non-optional, comparable mirrors for Table sorting.
    var displayTitle: String { title.isEmpty ? "Untitled" : title }
    var sortTitle: String { Self.sortKey(title) }
    var sortArtist: String { Self.sortKey(artist) }
    var sortYear: Int { year ?? 0 }
    var formatName: String { format.name }
    var discogsURL: URL? { discogsID.map { URL(string: "https://www.discogs.com/release/\($0)")! } }

    /// "The Beatles" sorts under B, like a record store bin.
    private static func sortKey(_ s: String) -> String {
        let lower = s.lowercased()
        for prefix in ["the ", "a ", "an "] where lower.hasPrefix(prefix) {
            return String(lower.dropFirst(prefix.count))
        }
        return lower
    }

    func matches(_ query: String) -> Bool {
        guard !query.isEmpty else { return true }
        return [title, artist, label, catalogNumber, barcode, genre, location, notes, format.name, year.map(String.init) ?? ""]
            .contains { $0.localizedCaseInsensitiveContains(query) }
    }
}
