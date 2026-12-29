# Crate

Catalogue your physical media — vinyl, cassettes, CDs, 8-tracks, reel-to-reel, MiniDisc, VHS, DVD, Blu-ray, LaserDisc, video games and game hardware.

Two versions live in this repo:

| | Runs on | Code |
| --- | --- | --- |
| **Web app** | Any browser — iPhone, Android, iPad, Mac, Windows. Installable to the home screen, works offline. | [`web/`](web) |
| **Mac app** | macOS 15+, native SwiftUI | [`Sources/Crate`](Sources/Crate) |

They don't share data. Move a collection between them with a collection import or a backup file (the web app can restore the Mac app's `library.json`).

---

## Web app

Plain HTML, CSS and JavaScript — no build step, no dependencies.

### Run locally

```bash
python3 -m http.server 8765 --directory web
```

Then open <http://localhost:8765>.

### Put it on your phone

The `web/` folder is a static site: host it anywhere that serves files over HTTPS (Netlify, Cloudflare Pages, Vercel, GitHub Pages). Open the URL on your phone, then:

- **iPhone/iPad:** Share → **Add to Home Screen**
- **Android:** ⋮ menu → **Install app**

After the first visit it works offline. When you change app files, bump `VERSION` in [`web/sw.js`](web/sw.js) so devices pick up the update.

### Using it

| Do this | How |
| --- | --- |
| Add an item | **+** button (or press N). "Add Another" keeps the sheet open with the same artist and format |
| Edit details | Tap/click an item. Desktop shows details on the right; phones and tablets use a sheet you can drag down to close |
| Find cover art | **Find Cover Art** on an item (or **⋯ → Find Missing Cover Art…**), then pick one — Return or double-click uses it |
| Your own cover | Tap the cover to choose a photo, or drag an image onto it |
| Filter | Sidebar on larger screens, chips under the search on phones |
| Several at once | ⌘/Ctrl- or Shift-click on desktop; **⋯ → Select Items** on phones |
| Delete | ⌫ or the Delete button — then **Undo** in the message that appears (or ⌘/Ctrl-Z) |
| Keyboard | `/` search · `N` new · arrows move · `Enter` open · `F` favorite · Esc close |
| Import | **⋯ → Import Collection…** with a CSV exported from Discogs (music), iCollect Everything (movies) or PriceCharting (games), or with Crate's own spreadsheet export from either app (cover art isn't included). Re-importing skips items already there |

### Your data

Stored in the browser on each device (IndexedDB) — your collection isn't uploaded anywhere (cover searches are the only thing that goes out; see below). Because browsers can clear site data, use **⋯ → Back Up Collection** now and then; the backup file includes cover art and restores with **⋯ → Restore from Backup…**.

---

## Cover art

Only open, keyless sources — you choose every cover:

| Items | Source |
|---|---|
| Records, CDs, tapes | [MusicBrainz](https://musicbrainz.org) + [Cover Art Archive](https://coverartarchive.org) — your exact pressing first when the item came from Discogs |
| VHS, DVD, Blu-ray | [Wikipedia](https://en.wikipedia.org) (the film's poster) |
| Video games | [libretro-thumbnails](https://github.com/libretro-thumbnails) box art, then Wikipedia |
| Consoles & accessories | Wikipedia, then [Wikimedia Commons](https://commons.wikimedia.org) photos |

Searching sends the item's title and artist/platform to these sites; nothing else leaves your device.

## Mac app

### Build & run

```bash
./scripts/build-app.sh
open build/Crate.app
```

Only the Command Line Tools are needed (no Xcode). Drag `build/Crate.app` into `/Applications` to keep it.

### Using it

| Do this | How |
| --- | --- |
| Add an item | ⌘N, or the **+** button. ⌥↩ adds and keeps the sheet open for the next one |
| Edit details | Select an item — the inspector on the right edits in place, auto-saved |
| Find cover art | ⇧⌘K (or right-click → Find Cover Art…); **File → Find Missing Cover Art…** steps through everything without a cover |
| Your own cover | Drag an image onto the cover in the inspector, or right-click it to paste/choose |
| Favorite | ⌘L, the heart button, or right-click |
| Covers / list | ⌘1 / ⌘2 |
| Show/hide inspector | ⌥⌘I, or Space in the cover grid |
| Delete | ⌫ — undo with ⌘Z |
| Edit many at once | ⌘-click or ⇧-click several items, then set format/shelf in the inspector |
| Import | File → Import Collection… (⇧⌘I) for Discogs, iCollect Everything or PriceCharting CSVs, or Crate's own CSV export from either app, or drop the CSV on the Dock icon |
| Export | File → Export Collection as CSV (⇧⌘E) |

### Your data

Stored in `~/Library/Application Support/Crate/` (File → Show Library in Finder):
- `library.json` — the whole collection, human-readable
- `Artwork/` — one JPEG per item

Back up that folder and you've backed up everything. Set `CRATE_LIBRARY_DIR` to point the app at a different folder.
