import AppKit
import Foundation

/// One cover the user can pick.
struct CoverCandidate: Identifiable, Hashable, Sendable {
    let id: String
    let thumbURL: URL
    let fullURL: URL
    /// Where it came from, e.g. "MusicBrainz".
    let source: String
    /// What it is, e.g. "Hotel California · 1976 · US".
    let detail: String
}

/// Finds cover art from open, keyless sources:
///   music    → MusicBrainz + Cover Art Archive (exact pressing via the Discogs ID when known)
///   film     → Wikipedia
///   games    → libretro-thumbnails box art, then Wikipedia
///   hardware → Wikimedia Commons photos, then Wikipedia
actor CoverArtService {
    static let shared = CoverArtService()

    nonisolated static let userAgent = "Crate/1.0 (https://github.com/jmbullard25/crate; personal media catalogue)"

    nonisolated let session: URLSession = {
        let config = URLSessionConfiguration.default
        config.httpAdditionalHeaders = ["User-Agent": CoverArtService.userAgent]
        config.urlCache = URLCache(memoryCapacity: 32 << 20, diskCapacity: 256 << 20)
        config.timeoutIntervalForRequest = 25
        return URLSession(configuration: config)
    }()

    /// MusicBrainz asks for at most one request per second; Wikimedia throttles bursts too.
    private var lastRequest: [String: Date] = [:]
    private var libretroIndex: [String: [String]] = [:]

    // MARK: Public

    /// The search text Crate starts with for an item; the user can edit it in the picker.
    nonisolated static func defaultQuery(for item: MediaItem) -> String {
        if item.format == .gameHardware { return hardwareQuery(item.title) }
        if item.format.isGame { return item.title.replacingOccurrences(of: #"\s*\[.*?\]"#, with: "", options: .regularExpression) }
        if item.format.isVideo || item.artist.isEmpty { return item.title }
        return "\(item.artist) \(item.title)"
    }

    func candidates(for item: MediaItem, query: String? = nil) async -> [CoverCandidate] {
        let custom = query.map { $0.trimmingCharacters(in: .whitespaces) }
        let edited = custom != nil && custom != Self.defaultQuery(for: item)
        var out: [CoverCandidate] = []
        switch item.format {
        case .videoGame:
            out += await libretro(platform: item.artist, title: edited ? custom! : item.title)
            out += await wikipedia(edited ? custom! : "\(Self.defaultQuery(for: item)) \(item.artist) video game")
        case .gameHardware:
            // The Wikipedia article's lead photo is usually the right console; Commons adds variants.
            out += await wikipedia(edited ? custom! : Self.hardwareQuery(item.title))
            out += await commons(edited ? custom! : Self.hardwareQuery(item.title))
        case _ where item.format.isVideo:
            let year = item.year.map { " \($0)" } ?? ""
            out += await wikipedia(edited ? custom! : "\(Self.filmTitle(item.title))\(year) film", preferFilm: true)
        default:
            if !edited, let id = item.discogsID { out += await musicBrainzExact(discogsID: id) }
            if edited {
                out += await musicBrainzSearch(free: custom!)
            } else {
                out += await musicBrainzSearch(artist: item.artist, title: item.title, year: item.year)
            }
        }
        var seen = Set<URL>()
        return out.filter { seen.insert($0.thumbURL).inserted }
    }

    func download(_ candidate: CoverCandidate) async -> NSImage? {
        for url in [candidate.fullURL, candidate.thumbURL] {
            if let data = try? await data(url), let image = NSImage(data: data) { return image }
        }
        return nil
    }

    // MARK: Music

    private func musicBrainzExact(discogsID: Int) async -> [CoverCandidate] {
        let resource = "https://www.discogs.com/release/\(discogsID)"
        guard let json = await mb("url", ["resource": resource, "inc": "release-rels"]),
              let relations = json["relations"] as? [[String: Any]] else { return [] }
        var out: [CoverCandidate] = []
        for rel in relations.prefix(2) {
            guard let release = rel["release"] as? [String: Any], let mbid = release["id"] as? String else { continue }
            let year = (release["date"] as? String).map { String($0.prefix(4)) } ?? ""
            let country = release["country"] as? String ?? ""
            // The release's own images (front first): photos of exactly this pressing.
            guard let caa = try? await fetchJSON(URL(string: "https://coverartarchive.org/release/\(mbid)")!),
                  let images = caa["images"] as? [[String: Any]] else { continue }
            for img in images.sorted(by: { ($0["front"] as? Bool ?? false) && !($1["front"] as? Bool ?? false) }).prefix(4) {
                guard let thumbs = img["thumbnails"] as? [String: Any],
                      let thumb = (thumbs["500"] ?? thumbs["large"]) as? String,
                      let full = (thumbs["1200"] ?? img["image"]) as? String,
                      let t = URL(string: thumb.replacingOccurrences(of: "http://", with: "https://")),
                      let f = URL(string: full.replacingOccurrences(of: "http://", with: "https://")) else { continue }
                let kind = (img["types"] as? [String])?.first ?? "Image"
                out.append(CoverCandidate(id: t.absoluteString, thumbURL: t, fullURL: f, source: "Your pressing",
                                          detail: [kind, year, country].filter { !$0.isEmpty }.joined(separator: " · ")))
            }
        }
        return out
    }

    private func musicBrainzSearch(artist: String, title: String, year: Int?) async -> [CoverCandidate] {
        let q = artist.isEmpty || artist.lowercased() == "various"
            ? "releasegroup:\"\(Self.luceneEscape(title))\""
            : "releasegroup:\"\(Self.luceneEscape(title))\" AND artist:\"\(Self.luceneEscape(artist))\""
        let strict = await musicBrainzReleaseGroups(query: q)
        guard !strict.isEmpty else { return await musicBrainzSearch(free: "\(artist) \(title)") }
        // Best guess first: exact title, a studio album over singles/compilations, then the year
        // closest to the item's (or the original release when the year is unknown).
        let want = Self.words(title).joined()
        func rank(_ c: CoverCandidate) -> (Int, Int, Int) {
            let parts = c.detail.components(separatedBy: " · ")
            let exact = Self.words(parts.first ?? "").joined() == want ? 0 : 1
            let album = parts.last == "Album" ? 0 : 1
            let y = parts.compactMap { Int($0) }.first { $0 > 1800 } ?? 9999
            let distance = year.map { abs($0 - y) } ?? y
            return (exact, album, distance)
        }
        return strict.enumerated().sorted { a, b in
            let ra = rank(a.element), rb = rank(b.element)
            return ra != rb ? ra < rb : a.offset < b.offset
        }.map(\.element)
    }

    private func musicBrainzSearch(free text: String) async -> [CoverCandidate] {
        await musicBrainzReleaseGroups(query: Self.luceneEscape(text))
    }

    private func musicBrainzReleaseGroups(query: String) async -> [CoverCandidate] {
        guard let json = await mb("release-group", ["query": query, "limit": "12"]),
              let groups = json["release-groups"] as? [[String: Any]] else { return [] }
        return groups.compactMap { rg in
            guard let id = rg["id"] as? String, (rg["score"] as? Int ?? 100) >= 60 else { return nil }
            let artist = (rg["artist-credit"] as? [[String: Any]] ?? [])
                .map { ($0["name"] as? String ?? "") + ($0["joinphrase"] as? String ?? "") }.joined()
            let year = (rg["first-release-date"] as? String).map { String($0.prefix(4)) } ?? ""
            let type = rg["primary-type"] as? String ?? ""
            return CoverCandidate(
                id: "rg-\(id)",
                thumbURL: URL(string: "https://coverartarchive.org/release-group/\(id)/front-500")!,
                fullURL: URL(string: "https://coverartarchive.org/release-group/\(id)/front-1200")!,
                source: "MusicBrainz",
                detail: [rg["title"] as? String ?? "", artist, year, type].filter { !$0.isEmpty }.joined(separator: " · "))
        }
    }

    private func mb(_ path: String, _ params: [String: String]) async -> [String: Any]? {
        await pace("musicbrainz", seconds: 1.1)
        var c = URLComponents(string: "https://musicbrainz.org/ws/2/\(path)")!
        c.queryItems = params.map { URLQueryItem(name: $0.key, value: $0.value) } + [URLQueryItem(name: "fmt", value: "json")]
        return try? await fetchJSON(c.url!)
    }

    // MARK: Wikipedia / Commons

    private func wikipedia(_ query: String, preferFilm: Bool = false) async -> [CoverCandidate] {
        await pace("wikimedia", seconds: 0.5)
        var c = URLComponents(string: "https://en.wikipedia.org/w/api.php")!
        c.queryItems = [
            .init(name: "action", value: "query"), .init(name: "format", value: "json"),
            .init(name: "generator", value: "search"), .init(name: "gsrsearch", value: query), .init(name: "gsrlimit", value: "10"),
            .init(name: "prop", value: "pageimages"), .init(name: "piprop", value: "thumbnail|name"),
            .init(name: "pithumbsize", value: "1000"), .init(name: "pilicense", value: "any"),
        ]
        guard let json = try? await fetchJSON(c.url!), let query = json["query"] as? [String: Any],
              let pages = (query["pages"] as? [String: Any])?.values.compactMap({ $0 as? [String: Any] }) else { return [] }
        let ordered = pages.sorted { ($0["index"] as? Int ?? 0) < ($1["index"] as? Int ?? 0) }
        var out: [CoverCandidate] = []
        for page in ordered {
            guard let thumb = page["thumbnail"] as? [String: Any], let src = thumb["source"] as? String,
                  let name = page["pageimage"] as? String, !name.lowercased().hasSuffix(".svg"),
                  let full = URL(string: src) else { continue }
            let title = page["title"] as? String ?? ""
            let small = URL(string: src.replacingOccurrences(of: "/1000px-", with: "/400px-")) ?? full
            out.append(CoverCandidate(id: "wp-\(title)", thumbURL: small, fullURL: full, source: "Wikipedia", detail: title))
        }
        if preferFilm {
            // Film articles first; soundtrack/novel articles stay available but sink to the end.
            let other = try? NSRegularExpression(pattern: #"\((soundtrack|album|song|novel|.*TV series|.*video game|musical|book|comics)"#, options: .caseInsensitive)
            func isOther(_ c: CoverCandidate) -> Bool {
                other?.firstMatch(in: c.detail, range: NSRange(c.detail.startIndex..., in: c.detail)) != nil
            }
            out = out.filter { !isOther($0) } + out.filter(isOther)
        }
        return out
    }

    private func commons(_ query: String) async -> [CoverCandidate] {
        await pace("wikimedia", seconds: 0.5)
        var c = URLComponents(string: "https://commons.wikimedia.org/w/api.php")!
        c.queryItems = [
            .init(name: "action", value: "query"), .init(name: "format", value: "json"),
            .init(name: "generator", value: "search"), .init(name: "gsrsearch", value: "\(query) filetype:bitmap"),
            .init(name: "gsrnamespace", value: "6"), .init(name: "gsrlimit", value: "12"),
            .init(name: "prop", value: "imageinfo"), .init(name: "iiprop", value: "url"), .init(name: "iiurlwidth", value: "1000"),
        ]
        guard let json = try? await fetchJSON(c.url!), let query = json["query"] as? [String: Any],
              let pages = (query["pages"] as? [String: Any])?.values.compactMap({ $0 as? [String: Any] }) else { return [] }
        return pages.sorted { ($0["index"] as? Int ?? 0) < ($1["index"] as? Int ?? 0) }.compactMap { page in
            guard let info = (page["imageinfo"] as? [[String: Any]])?.first,
                  let thumb = info["thumburl"] as? String, let full = URL(string: thumb) else { return nil }
            let title = (page["title"] as? String ?? "").replacingOccurrences(of: "File:", with: "")
            let small = URL(string: thumb.replacingOccurrences(of: "/1000px-", with: "/400px-")) ?? full
            let name = (title as NSString).deletingPathExtension.replacingOccurrences(of: "-", with: " ")
            return CoverCandidate(id: "wc-\(title)", thumbURL: small, fullURL: full, source: "Wikimedia Commons", detail: name)
        }
    }

    // MARK: libretro

    /// Platform names as Crate stores them → libretro-thumbnails system folders.
    nonisolated static func libretroSystem(for platform: String) -> String? {
        let p = platform.lowercased().replacingOccurrences(of: "nintendo ", with: "")
        let map: [(String, String)] = [
            ("snes", "Nintendo - Super Nintendo Entertainment System"),
            ("super nintendo", "Nintendo - Super Nintendo Entertainment System"),
            ("nes", "Nintendo - Nintendo Entertainment System"),
            ("entertainment system", "Nintendo - Nintendo Entertainment System"),
            ("64", "Nintendo - Nintendo 64"),
            ("gamecube", "Nintendo - GameCube"),
            ("wii u", "Nintendo - Wii U"),
            ("wii", "Nintendo - Wii"),
            ("game boy advance", "Nintendo - Game Boy Advance"),
            ("game boy color", "Nintendo - Game Boy Color"),
            ("game boy", "Nintendo - Game Boy"),
            ("3ds", "Nintendo - Nintendo 3DS"),
            ("ds", "Nintendo - Nintendo DS"),
            ("playstation 4", "Sony - PlayStation 4"),
            ("playstation 3", "Sony - PlayStation 3"),
            ("playstation 2", "Sony - PlayStation 2"),
            ("psp", "Sony - PlayStation Portable"),
            ("playstation", "Sony - PlayStation"),
            ("xbox 360", "Microsoft - Xbox 360"),
            ("xbox", "Microsoft - Xbox"),
            ("genesis", "Sega - Mega Drive - Genesis"),
            ("dreamcast", "Sega - Dreamcast"),
            ("saturn", "Sega - Saturn"),
            ("master system", "Sega - Master System - Mark III"),
            ("game gear", "Sega - Game Gear"),
            ("atari 2600", "Atari - 2600"),
        ]
        return map.first { p.contains($0.0) }?.1
    }

    private func libretro(platform: String, title: String) async -> [CoverCandidate] {
        guard let system = Self.libretroSystem(for: platform) else { return [] }
        let base = "https://thumbnails.libretro.com/\(system.addingPercentEncoding(withAllowedCharacters: .urlPathAllowed)!)/Named_Boxarts/"
        if libretroIndex[system] == nil {
            guard let data = try? await data(URL(string: base)!), let html = String(data: data, encoding: .utf8) else { return [] }
            let regex = try! NSRegularExpression(pattern: #"href="([^"?/]+\.png)""#)
            libretroIndex[system] = regex.matches(in: html, range: NSRange(html.startIndex..., in: html)).compactMap {
                Range($0.range(at: 1), in: html).flatMap { String(html[$0]).removingPercentEncoding }
                    .map { CFXMLCreateStringByUnescapingEntities(nil, String($0.dropLast(4)) as CFString, nil) as String }
            }
        }
        let names = libretroIndex[system] ?? []
        let wantWords = Self.words(title)
        guard !wantWords.isEmpty else { return [] }
        let want = wantWords.joined()
        // Score: exact base title > all words present; USA/World releases first; skip hacks/translations ("[...]").
        // Prefer No-Intro names ("DuckTales (USA)") over TOSEC duplicates ("Duck Tales (1989-09)(Capcom)(US)").
        let noIntro = names.filter { !$0.contains("[") && $0.range(of: #"\(\d{4}"#, options: .regularExpression) == nil }
        let scored: [(String, Int)] = noIntro.compactMap { name in
            let baseTitle = Self.words(String(name.split(separator: "(").first ?? "")).joined()
            var score: Int
            if baseTitle == want { score = 0 }
            else if Set(Self.words(name)).isSuperset(of: wantWords) { score = 10 }
            else if baseTitle.hasPrefix(want) || want.hasPrefix(baseTitle) && baseTitle.count > 3 { score = 20 }
            else { return nil }
            if name.contains("(USA") { score += 0 } else if name.contains("(World") { score += 1 } else { score += 3 }
            if name.contains("Beta") || name.contains("Proto") || name.contains("Demo") { score += 5 }
            return (name, score * 1000 + name.count)
        }
        // Loose prefix matches ("DuckTales 2" for "DuckTales") only when there's nothing closer.
        let close = scored.filter { $0.1 < 20_000 }
        return (close.isEmpty ? scored : close).sorted { $0.1 < $1.1 }.prefix(8).map { name, _ in
            let url = URL(string: base + name.addingPercentEncoding(withAllowedCharacters: .urlPathAllowed)!
                .replacingOccurrences(of: "&", with: "%26") + ".png")!
            let region = name.range(of: #"\(([^)]*)\)"#, options: .regularExpression).map { String(name[$0]).trimmingCharacters(in: CharacterSet(charactersIn: "()")) } ?? ""
            return CoverCandidate(id: "lr-\(name)", thumbURL: url, fullURL: url, source: "libretro",
                                  detail: [String(name.split(separator: "(").first ?? "").trimmingCharacters(in: .whitespaces), region]
                                    .filter { !$0.isEmpty }.joined(separator: " · "))
        }
    }

    // MARK: Helpers

    nonisolated static func words(_ s: String) -> [String] {
        s.lowercased()
            .replacingOccurrences(of: "&", with: " and ")
            .folding(options: .diacriticInsensitive, locale: nil)
            .components(separatedBy: CharacterSet.alphanumerics.inverted)
            .filter { !$0.isEmpty && !["the", "a", "an"].contains($0) }
    }

    nonisolated static func filmTitle(_ title: String) -> String {
        title
            .replacingOccurrences(of: #"^\d{3}\s+"#, with: "", options: .regularExpression)       // "007 Dr. No"
            .replacingOccurrences(of: #"\s*\((VHS|DVD|Blu-ray|Widescreen|Full Screen)\)"#, with: "",
                                  options: [.regularExpression, .caseInsensitive])
    }

    /// "Nintendo NES Console" → "Nintendo Entertainment System"; "Playstation 3 Slim System 120GB" → "Playstation 3 Slim".
    nonisolated static func hardwareQuery(_ title: String) -> String {
        var t = title
        for (pattern, replacement) in [
            (#"\b\d+\s?(GB|TB)\b"#, ""),
            (#"\b(Console|System)\b"#, ""),
            (#"^Nintendo\s+(?=S?NES\b)"#, ""),
            (#"\bSNES\b"#, "Super Nintendo Entertainment System"),
            (#"\bNES\b(?!\s+\w+\s*(Controller|Zapper|Advantage|Max))"#, "Nintendo Entertainment System"),
        ] {
            t = t.replacingOccurrences(of: pattern, with: replacement, options: [.regularExpression, .caseInsensitive])
        }
        return t.replacingOccurrences(of: #"\s+"#, with: " ", options: .regularExpression).trimmingCharacters(in: .whitespaces)
    }

    nonisolated static func luceneEscape(_ s: String) -> String {
        var out = ""
        for ch in s {
            if "+-&|!(){}[]^\"~*?:\\/".contains(ch) { out.append("\\") }
            out.append(ch)
        }
        return out
    }

    private func pace(_ host: String, seconds: Double) async {
        let now = Date()
        let next = max(now, (lastRequest[host] ?? .distantPast).addingTimeInterval(seconds))
        lastRequest[host] = next
        let wait = next.timeIntervalSince(now)
        if wait > 0 { try? await Task.sleep(for: .seconds(wait)) }
    }

    private func data(_ url: URL) async throws -> Data {
        for attempt in 0..<3 {
            let (data, response) = try await session.data(from: url)
            let status = (response as? HTTPURLResponse)?.statusCode ?? 200
            if status == 429 || status == 503 {
                try await Task.sleep(for: .seconds(2 + attempt * 3))
                continue
            }
            guard (200..<300).contains(status) else { throw URLError(.badServerResponse) }
            return data
        }
        throw URLError(.cannotLoadFromNetwork)
    }

    private func fetchJSON(_ url: URL) async throws -> [String: Any] {
        let d = try await data(url)
        return (try JSONSerialization.jsonObject(with: d)) as? [String: Any] ?? [:]
    }
}

/// Thumbnails for the picker, loaded through the service's session (proper User-Agent, disk cache).
@MainActor
final class CoverThumbnailCache {
    static let shared = CoverThumbnailCache()
    private let cache = NSCache<NSURL, NSImage>()

    func cached(_ url: URL) -> NSImage? { cache.object(forKey: url as NSURL) }

    func load(_ url: URL) async -> NSImage? {
        if let hit = cached(url) { return hit }
        guard let (data, response) = try? await CoverArtService.shared.session.data(from: url),
              (response as? HTTPURLResponse)?.statusCode ?? 200 < 300,
              let image = NSImage(data: data) else { return nil }
        cache.setObject(image, forKey: url as NSURL)
        return image
    }
}
