import Foundation

/// Picks the right reader for a collection export by looking at its columns.
enum CollectionImport {
    static func parse(_ text: String, existing: [MediaItem]) throws -> DiscogsImport.Result {
        let header = CSV.parse(String(text.prefix(4000))).first?.map { $0.trimmingCharacters(in: .whitespacesAndNewlines) } ?? []
        // Before Discogs: Crate's export also has Artist, Title and Format columns.
        if ["Title", "Format", "Catalog #", "Favorite", "Wishlist"].allSatisfy(header.contains) {
            return CrateImport.parse(text, existing: existing)
        }
        if header.contains("product-name") && header.contains("console-name") {
            return PriceChartingImport.parse(text, existing: existing)
        }
        if header.contains("Item ID") || header.contains("Movie Release Year") {
            return try ICollectImport.parse(text, existing: existing)
        }
        return try DiscogsImport.parse(text, existing: existing)
    }
}

/// Reads Crate's own CSV export (from the Mac or web app) back into MediaItems.
enum CrateImport {
    /// Title + artist + format + the second it was added identifies a copy.
    private struct CopyKey: Hashable {
        let title: String
        let artist: String
        let format: MediaFormat
        let added: Int

        init(_ item: MediaItem) {
            title = item.title
            artist = item.artist
            format = item.format
            added = Int(item.dateAdded.timeIntervalSince1970.rounded(.down))
        }
    }

    static func parse(_ text: String, existing: [MediaItem]) -> DiscogsImport.Result {
        let rows = CSV.parse(text)
        let header = rows.first?.map { $0.trimmingCharacters(in: .whitespacesAndNewlines) } ?? []
        let col = Dictionary(header.enumerated().map { ($1, $0) }, uniquingKeysWith: { a, _ in a })

        // Counting keeps identical copies, while re-importing the same file adds nothing.
        var already: [CopyKey: Int] = [:]
        for item in existing { already[CopyKey(item), default: 0] += 1 }

        // The Mac app writes whole seconds; the web app includes milliseconds.
        let wholeSeconds = ISO8601DateFormatter()
        let milliseconds = ISO8601DateFormatter()
        milliseconds.formatOptions = [.withInternetDateTime, .withFractionalSeconds]

        var items: [MediaItem] = []
        var skipped = 0
        for row in rows.dropFirst() where row.contains(where: { !$0.isEmpty }) {
            func field(_ name: String) -> String {
                guard let i = col[name], i < row.count else { return "" }
                return row[i]
            }
            var item = MediaItem(
                title: field("Title"),
                artist: field("Artist"),
                format: MediaFormat.allCases.first { $0.name == field("Format") } ?? .other,
                year: Int(field("Year")).flatMap { $0 > 0 ? $0 : nil }
            )
            item.label = field("Label")
            item.catalogNumber = field("Catalog #")
            item.barcode = field("Barcode")
            item.genre = field("Genre")
            item.condition = condition(field("Condition"))
            item.sleeveCondition = condition(field("Sleeve"))
            item.location = field("Location")
            item.rating = min(5, max(0, Int(field("Rating")) ?? 0))
            item.isFavorite = field("Favorite") == "Yes"
            item.isWishlist = field("Wishlist") == "Yes"
            item.discogsID = Int(field("Discogs Release"))
            item.notes = field("Notes")
            let added = field("Date Added")
            if let date = wholeSeconds.date(from: added) ?? milliseconds.date(from: added) { item.dateAdded = date }

            let key = CopyKey(item)
            if let n = already[key], n > 0 {
                already[key] = n - 1
                skipped += 1
                continue
            }
            items.append(item)
        }
        return DiscogsImport.Result(items: items, skippedDuplicates: skipped)
    }

    private static func condition(_ short: String) -> MediaCondition {
        MediaCondition.allCases.first { $0.short == short } ?? .unknown
    }
}

/// Reads a PriceCharting collection export (video games and hardware) into MediaItems.
enum PriceChartingImport {
    static func parse(_ text: String, existing: [MediaItem]) -> DiscogsImport.Result {
        let rows = CSV.parse(text)
        let header = rows.first?.map { $0.trimmingCharacters(in: .whitespacesAndNewlines) } ?? []
        let col = Dictionary(header.enumerated().map { ($1, $0) }, uniquingKeysWith: { a, _ in a })

        // Title + platform + format identifies a copy; counting keeps real duplicates (quantity > 1)
        // while re-importing the same file adds nothing.
        var already: [String: Int] = [:]
        for item in existing where item.format.isGame { already[key(item), default: 0] += 1 }

        let dateFormatter = DateFormatter()
        dateFormatter.locale = Locale(identifier: "en_US_POSIX")
        dateFormatter.dateFormat = "yyyy-MM-dd"

        var items: [MediaItem] = []
        var skipped = 0
        for row in rows.dropFirst() where row.contains(where: { !$0.isEmpty }) {
            func field(_ name: String) -> String {
                guard let i = col[name], i < row.count else { return "" }
                return row[i].trimmingCharacters(in: .whitespacesAndNewlines)
            }
            let title = field("product-name")
            guard !title.isEmpty else { continue }
            var item = MediaItem(title: title, artist: platformName(field("console-name")),
                                 format: isHardware(title) ? .gameHardware : .videoGame)
            if let d = dateFormatter.date(from: field("date-entered")) { item.dateAdded = d }
            let includes = field("include-string")
            item.notes = [includes.isEmpty ? nil : "Includes: \(includes)", field("notes").isEmpty ? nil : field("notes")]
                .compactMap { $0 }.joined(separator: "\n")
            item.isWishlist = field("folder").lowercased().contains("wish")

            for _ in 0..<max(1, Int(field("quantity")) ?? 1) {
                let k = key(item)
                if let n = already[k], n > 0 { already[k] = n - 1; skipped += 1; continue }
                var copy = item
                copy.id = UUID()
                items.append(copy)
            }
        }
        return DiscogsImport.Result(items: items, skippedDuplicates: skipped)
    }

    private static func key(_ i: MediaItem) -> String { "\(i.title.lowercased())|\(i.artist.lowercased())|\(i.format.rawValue)" }

    static func platformName(_ s: String) -> String {
        s.replacingOccurrences(of: "Playstation", with: "PlayStation")
    }

    /// Consoles, controllers and add-ons rather than games.
    static func isHardware(_ title: String) -> Bool {
        let t = title.lowercased()
        return ["console", "controller", "system", "zapper", "light gun", "game genie", "dualshock", "nes max", "nes advantage"]
            .contains { t.contains($0) }
    }
}

/// Reads an iCollect Everything export (Movies collection) into MediaItems.
enum ICollectImport {
    static func parse(_ text: String, existing: [MediaItem]) throws -> DiscogsImport.Result {
        let rows = CSV.parse(text)
        guard let header = rows.first?.map({ $0.trimmingCharacters(in: .whitespacesAndNewlines) }), header.contains("Title") else {
            throw DiscogsImport.ImportError.notDiscogs
        }
        let col = Dictionary(header.enumerated().map { ($1, $0) }, uniquingKeysWith: { a, _ in a })

        // A copy matches if barcode + title match. Counting lets genuine duplicate copies through
        // while re-importing the same file adds nothing.
        var already: [String: Int] = [:]
        for item in existing { already[key(item), default: 0] += 1 }

        var items: [MediaItem] = []
        var skipped = 0
        for row in rows.dropFirst() where row.contains(where: { !$0.isEmpty }) {
            func field(_ name: String) -> String {
                guard let i = col[name], i < row.count else { return "" }
                return row[i].trimmingCharacters(in: .whitespacesAndNewlines)
            }
            let formats = field("Format")
            var item = MediaItem(
                title: articleFirst(field("Title")),
                artist: "",
                format: format(from: formats),
                year: Int(field("Movie Release Year")).flatMap { $0 > 0 ? $0 : nil }
            )
            item.barcode = field("Barcode")
            item.isWishlist = field("Collection/Wishlist").lowercased().hasPrefix("wish")
            if formats.contains(",") { item.notes = "Formats: \(formats)" }

            let k = key(item)
            if let n = already[k], n > 0 {
                already[k] = n - 1
                skipped += 1
                continue
            }
            items.append(item)
        }
        return DiscogsImport.Result(items: items, skippedDuplicates: skipped)
    }

    private static func key(_ item: MediaItem) -> String {
        "\(item.barcode)|\(item.title.lowercased())"
    }

    /// "Godfather, The" → "The Godfather"
    static func articleFirst(_ s: String) -> String {
        for article in ["The", "A", "An"] where s.hasSuffix(", \(article)") {
            return "\(article) " + s.dropLast(article.count + 2)
        }
        return s
    }

    /// iCollect lists formats like "DVD, VHS"; the first one decides.
    static func format(from s: String) -> MediaFormat {
        let first = s.split(separator: ",").first?.trimmingCharacters(in: .whitespaces).lowercased() ?? ""
        switch first {
        case "vhs": return .vhs
        case "dvd", "dvd-r": return .dvd
        case "blu-ray", "4k ultra hd", "4k": return .bluRay
        case "laser disc", "laserdisc": return .laserDisc
        default: return .other
        }
    }
}

/// Reads a Discogs collection export (Discogs → Collection → Export) into MediaItems.
enum DiscogsImport {
    struct Result {
        var items: [MediaItem]
        var skippedDuplicates: Int
    }

    enum ImportError: LocalizedError {
        case notDiscogs
        var errorDescription: String? {
            "This doesn't look like a Discogs or iCollect export. Expected columns like Title and Format."
        }
    }

    /// - Parameter existing: items already in the library; rows already imported are skipped,
    ///   so re-importing a newer export only adds what's new.
    static func parse(_ text: String, existing: [MediaItem]) throws -> Result {
        let rows = CSV.parse(text)
        guard let header = rows.first?.map({ $0.trimmingCharacters(in: .whitespacesAndNewlines) }),
              header.contains("Artist"), header.contains("Title"), header.contains("Format") else {
            throw ImportError.notDiscogs
        }
        let col = Dictionary(header.enumerated().map { ($1, $0) }, uniquingKeysWith: { a, _ in a })

        let customFields = header.filter { $0.hasPrefix("Collection ") && !ownFields.contains($0) }

        // A wantlist export has the release but no collection folder. Its rows go on the wishlist, once per release:
        // they have no copy to tell apart, and one that's since been bought shouldn't come back as wanted.
        let isWantlist = header.contains("release_id") && !header.contains("CollectionFolder")
        func key(_ item: MediaItem) -> String? { isWantlist ? item.discogsID.map(String.init) : importKey(item) }

        var alreadyImported = Set(existing.compactMap(key))
        var items: [MediaItem] = []
        var skipped = 0

        for row in rows.dropFirst() where row.contains(where: { !$0.isEmpty }) {
            func field(_ name: String) -> String {
                guard let i = col[name], i < row.count else { return "" }
                return row[i].trimmingCharacters(in: .whitespacesAndNewlines)
            }

            let folder = field("CollectionFolder")
            var item = MediaItem(
                title: field("Title"),
                artist: cleanArtist(field("Artist")),
                format: format(from: field("Format"), folder: folder),
                year: Int(field("Released")).flatMap { $0 > 0 ? $0 : nil }
            )
            item.label = dedupeList(field("Label"))
            let catalog = field("Catalog#")
            item.catalogNumber = catalog.lowercased() == "none" ? "" : catalog
            item.genre = field("Collection Genre")
            item.condition = condition(field("Collection Media Condition"))
            let sleeve = field("Collection Sleeve Condition")
            item.sleeveCondition = condition(sleeve)
            item.location = folder == "Uncategorized" ? "" : folder // Discogs' folder for anything not filed
            item.rating = min(5, max(0, Int(field("Rating")) ?? 0))
            item.discogsID = Int(field("release_id"))
            if let date = dateFormatter.date(from: field("Date Added")) { item.dateAdded = date }

            var notes = [field("Collection Notes").isEmpty ? field("Notes") : field("Collection Notes")]
            if ["No Cover", "Generic"].contains(sleeve) { notes.append("Sleeve: \(sleeve)") }
            for name in customFields where !field(name).isEmpty {
                notes.append("\(name.dropFirst("Collection ".count)): \(field(name))")
            }
            item.notes = notes.filter { !$0.isEmpty }.joined(separator: "\n")

            item.isWishlist = isWantlist
            if let key = key(item) {
                if alreadyImported.contains(key) { skipped += 1; continue }
                if isWantlist { alreadyImported.insert(key) }
            }
            items.append(item)
        }
        return Result(items: items, skippedDuplicates: skipped)
    }

    // Discogs names collection fields "Collection <field>". These have their own place in Crate;
    // any others (price paid, seller…) are the collector's own, and go into the notes by name.
    private static let ownFields: Set<String> = [
        "Collection Media Condition", "Collection Sleeve Condition", "Collection Genre", "Collection Notes",
    ]

    // Same Discogs release added at the same moment = same physical copy.
    private static func importKey(_ item: MediaItem) -> String? {
        item.discogsID.map { "\($0)@\(Int(item.dateAdded.timeIntervalSince1970))" }
    }

    private static let dateFormatter: DateFormatter = {
        let f = DateFormatter()
        f.locale = Locale(identifier: "en_US_POSIX")
        f.dateFormat = "yyyy-MM-dd HH:mm:ss"
        return f
    }()

    /// Discogs disambiguates artists as "Chicago (2)" and marks name variations with "*".
    static func cleanArtist(_ s: String) -> String {
        s.replacingOccurrences(of: #"\s\(\d+\)"#, with: "", options: .regularExpression)
            .replacingOccurrences(of: "*", with: "")
            .trimmingCharacters(in: .whitespaces)
    }

    /// "A&M Records, A&M Records" → "A&M Records"
    static func dedupeList(_ s: String) -> String {
        var seen = Set<String>()
        return s.split(separator: ",")
            .map { cleanArtist(String($0)) }
            .filter { !$0.isEmpty && seen.insert($0).inserted }
            .joined(separator: ", ")
    }

    /// Discogs formats look like "2xLP, Album, RE" or "CD + DVD". The first recognisable media token wins.
    static func format(from s: String, folder: String) -> MediaFormat {
        let tokens = s.split(whereSeparator: { $0 == "," || $0 == "+" })
            .map { $0.trimmingCharacters(in: .whitespaces).lowercased() }
            .map { $0.replacingOccurrences(of: #"^\d+x"#, with: "", options: .regularExpression) }
        for t in tokens {
            switch t {
            case "lp", "7\"", "10\"", "12\"", "flexi", "vinyl", "shellac", "lathe cut", "acetate": return .vinyl
            case "cass", "cassette", "microcassette": return .cassette
            case "cd", "cdr", "hdcd", "sacd", "hybrid", "cdv", "minimax": return .cd
            case "8-trk", "8-track cartridge": return .eightTrack
            case "reel", "reel-to-reel": return .reelToReel
            case "minidisc", "md": return .miniDisc
            case "vhs": return .vhs
            case "dvd", "dvd-v", "dvd-a", "dvdr": return .dvd
            case "blu-ray", "blu-ray-r": return .bluRay
            case "laserdisc", "ld": return .laserDisc
            default: continue
            }
        }
        // Fall back to the collection folder name ("Records", "CD's", "Cassettes").
        let f = folder.lowercased()
        if f.contains("record") || f.contains("vinyl") || f.contains("lp") { return .vinyl }
        if f.contains("cass") || f.contains("tape") { return .cassette }
        if f.contains("cd") { return .cd }
        return .other
    }

    static func condition(_ s: String) -> MediaCondition {
        switch s.trimmingCharacters(in: .whitespacesAndNewlines) {
        case "Mint (M)": .mint
        case "Near Mint (NM or M-)": .nearMint
        case "Very Good Plus (VG+)": .veryGoodPlus
        case "Very Good (VG)": .veryGood
        case "Good Plus (G+)": .goodPlus
        case "Good (G)": .good
        case "Fair (F)": .fair
        case "Poor (P)": .poor
        default: .unknown
        }
    }
}

/// Minimal RFC 4180 CSV reader: quoted fields, escaped quotes, and newlines inside quotes.
enum CSV {
    static func parse(_ text: String) -> [[String]] {
        var rows: [[String]] = []
        var row: [String] = []
        var field = ""
        var inQuotes = false
        var chars = text.unicodeScalars.makeIterator()
        var pending: Unicode.Scalar? = chars.next()
        if pending == "\u{FEFF}" { pending = chars.next() } // byte-order mark

        while let c = pending {
            pending = chars.next()
            if inQuotes {
                if c == "\"" {
                    if pending == "\"" { field.unicodeScalars.append("\""); pending = chars.next() }
                    else { inQuotes = false }
                } else {
                    field.unicodeScalars.append(c)
                }
            } else {
                switch c {
                case "\"": inQuotes = true
                case ",": row.append(field); field = ""
                case "\r": break
                case "\n": row.append(field); rows.append(row); row = []; field = ""
                default: field.unicodeScalars.append(c)
                }
            }
        }
        if !field.isEmpty || !row.isEmpty { row.append(field); rows.append(row) }
        return rows
    }
}
