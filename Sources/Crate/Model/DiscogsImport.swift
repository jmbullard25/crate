import Foundation

/// Reads a Discogs collection export (Discogs → Collection → Export) into MediaItems.
enum DiscogsImport {
    struct Result {
        var items: [MediaItem]
        var skippedDuplicates: Int
    }

    enum ImportError: LocalizedError {
        case notDiscogs
        var errorDescription: String? {
            "This doesn't look like a Discogs collection export. Expected columns like Artist, Title, Format and release_id."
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

        let alreadyImported = Set(existing.compactMap(importKey))
        var items: [MediaItem] = []
        var skipped = 0

        for row in rows.dropFirst() where row.contains(where: { !$0.isEmpty }) {
            func field(_ name: String) -> String {
                guard let i = col[name], i < row.count else { return "" }
                return row[i].trimmingCharacters(in: .whitespacesAndNewlines)
            }

            var item = MediaItem(
                title: field("Title"),
                artist: cleanArtist(field("Artist")),
                format: format(from: field("Format"), folder: field("CollectionFolder")),
                year: Int(field("Released")).flatMap { $0 > 0 ? $0 : nil }
            )
            item.label = dedupeList(field("Label"))
            let catalog = field("Catalog#")
            item.catalogNumber = catalog.lowercased() == "none" ? "" : catalog
            item.genre = field("Collection Genre")
            item.condition = condition(field("Collection Media Condition"))
            let sleeve = field("Collection Sleeve Condition")
            item.sleeveCondition = condition(sleeve)
            item.rating = min(5, max(0, Int(field("Rating")) ?? 0))
            item.discogsID = Int(field("release_id"))
            if let date = dateFormatter.date(from: field("Date Added")) { item.dateAdded = date }

            var notes = field("Collection Notes")
            if ["No Cover", "Generic"].contains(sleeve) {
                notes = [notes, "Sleeve: \(sleeve)"].filter { !$0.isEmpty }.joined(separator: "\n")
            }
            item.notes = notes

            if let key = importKey(item), alreadyImported.contains(key) {
                skipped += 1
                continue
            }
            items.append(item)
        }
        return Result(items: items, skippedDuplicates: skipped)
    }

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
