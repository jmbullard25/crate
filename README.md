# Crate

Catalogue your physical media — vinyl, cassettes, CDs, 8-tracks, reel-to-reel, MiniDisc, DCC, VHS, Betamax, DVD, HD DVD, Blu-ray, 4K Ultra HD, LaserDisc, video games and game hardware, and digital games.

Two versions live in this repo:

| | Runs on | Code |
| --- | --- | --- |
| **Web app** | Any browser — iPhone, Android, iPad, Mac, Windows. Installable to the home screen, works offline. | [`web/`](web) |
| **Mac app** | macOS 15+, native SwiftUI | [`Sources/Crate`](Sources/Crate) |

On their own they don't share data; the web app can also [sync through your NAS](#host-it-on-your-nas). Move a collection between them with a collection import or a backup file (the web app can restore the Mac app's `library.json`).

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
| Scan a barcode | **+**, then **Scan Barcode**. Crate looks it up and fills in the details for you to check; "Add & Scan Next" goes straight to the next one. It tells you when you already have the item. You can also type the number or use a photo |
| Add a console or accessory | **+**, then **Console** or **Accessory** (web app only): pick it by its drawing, or search for it (“snes”, “light gun”). Crate fills in the name and console, lets you choose the color, and says which ones you have. For another brand, pick **Other Controller** or **Other Accessory** and type its name, or just type the name (“8BitDo Ultimate”) |
| Edit details | Tap/click an item: its cover lifts off the shelf, the record, tape, disc or cartridge slides out of it, with its title, a small drawing of what it's on and the details underneath. Tap the cover to put it back in. **Done**, Esc or a click outside closes it; on phones you can also swipe it down, from anywhere once it's scrolled to the top: the record slides back in as you go |
| The back | Swipe an opened item's cover left or right to turn it over, or drag it with the mouse; tap to turn it back. It turns as the real thing would, with a spine, its thickness and the light passing over it. Where it's open you look inside: bare board for a cardboard box, or the plastic of that console's or format's case. The picture is the one labelled **Back Cover** under **Inserts & Extras**, which Crate finds among Discogs' photos by itself. Without one, add your own right there |
| Gatefolds | A cover marked **Gatefold** opens when you tap it, to show what's printed inside; tap again to close it. The first time you open a record, Crate compares Discogs' photos of it with each other and with those of up to 8 other pressings, to find the back and the inside: by their shape and order, by whether two of them continue each other across the fold, and by what several pressings show. If your gatefold has no photo of its inside, another pressing's is shown. It takes a few seconds, happens on your device without AI, and only which photo shows what is kept. The button under **Inserts & Extras** corrects whether yours is one. The picture inside is Discogs' or your own: open any picture and choose what it **Shows** (both halves, or the left and right one) |
| Inserts and extras | **Inserts & Extras** on an item shows Discogs' photos of your pressing (with your own server and a Discogs token) and the ones you add of inserts, posters, booklets or manuals. Tap one to see it as large as the screen, pinch or double-tap to zoom in. Your own photos are kept with the item, synced and in backups. Discogs' are only looked up when you open the item, so they aren't there offline |
| Vinyl color | Every record in the sleeve slides out, as many as Discogs lists (set the number under **Color** if that's wrong). It has the color Discogs lists for your pressing, looked up the first time you open it (needs a Discogs token, see Discogs Covers). **Color** in its details corrects it by hand: a pattern with up to four colors of any shade, see-through or not, or **Use a Photo of the Record** to draw it from one of your pressing's photos on Discogs or one you took. The part of the photo with the record is kept with the item, also in backups |
| Cartridge color | Game cartridges and cards have their console's usual color, or the one a well-known game came in (such as a yellow Donkey Kong 64). **Color** in the game's details changes it: any shade, see-through or not |
| Consoles & accessories | Hardware is drawn instead of shown as a photo: every console in Crate's list, plus about 45 controllers and accessories, from the NES Zapper and Atari joystick to the DualSense. Open one and it comes to life, such as the NES door taking a cartridge, which is one of your own games with its cover. Tap to put it away or play it again. The color comes from the title, and **Look** in its details changes it or shows **Your Photo** instead, which is always kept. Controllers by any other brand share one drawing and other accessories share another, both in a choice of colors. Consoles without a drawing keep their photo, and so do things like cases and manuals |
| Original or modified | Consoles and accessories have **Originality** beside their condition (web app only): **All Original** or **Modified**, with a list of what was changed, such as an LCD screen. Each copy has its own. The list view shows it, the search finds it (try “modified” or “LCD”), and it's in the spreadsheet export and the insurance list |
| Find cover art | **Find Cover Art** on an item (or **⋯ → Find Missing Cover Art…**), then pick one — Return or double-click uses it |
| Track list and times | Looked up the first time you open an album, then kept with it (web app only). **Look Up Again** replaces it, for example after correcting the title |
| Your own cover | Tap the cover to choose a photo, or drag an image onto it |
| Filter | The sidebar; on phones, open it with the button at the top left. The arrow beside a row shows what's inside: formats for the library's own lists, genres for music, consoles for games and hardware |
| Sort | The button with two arrows. All Items, Recently Added, Favorites and Wishlist have a section for each format, sorted inside; sorting by genre or console makes those the sections instead. Within a single format, year and date added have headers too |
| Right-click menus | Right-click an item, a row in the side menu or the space around the items for what you can do with it (press and hold an item or a row on a phone). Right-clicking one of several selected items is about all of them |
| Genres | Set one on an item, or select several and set it for all of them. Every music format shares the same genres. To turn a shelf of music into a genre, right-click it in the sidebar (press and hold on a phone); that can be undone |
| Refresh | On phones and tablets, pull the collection down from the top: it syncs with your server, if you have one, and picks up a new version of Crate |
| See which version you have | At the bottom of the **⋯** menu. Compare it between devices to see whether one still has an older Crate |
| More than one copy | Open the item and press **+** beside **Quantity** (web app only). Each copy has its own condition, shelf, date and notes; **Remove** or **−** takes one away, and **Undo** brings it back. Covers and lists show how many you have, such as ×2, and every copy counts in the totals. The spreadsheet export has a row for each copy |
| Price and value | Each copy has **Price Paid** and **Value**, in dollars (web app only). **⋯ → Collection Value…** adds them up by format, fills in prices that an import left in the notes, looks up values on Discogs, lists the records that still need something (tap one to open it), and prints a list for your insurer (or saves it as a PDF). Sort by **Value** to see the most valuable first. The wishlist isn't counted, and digital games have no value |
| Duplicates | **⋯ → Find Duplicates…** lists what seems to be in Crate twice (web app only). **Merge into 2 Copies** makes one item with a copy for each; **I Only Have One** is for something entered twice; **Not the Same** hides the suggestion on that device. **Undo** brings the items back. Different pressings, formats and consoles aren't duplicates. While you type a title under **+**, Crate also says when you already have it, or have it on your wishlist |
| Digital games | Add one like anything else, with **Digital Game** as its format and the console it's for (web app only). They have no condition, shelf or barcode. Any game, digital or not, can have its hours played and the DLC you own; sort by **Hours Played** to see the most played first |
| Steam library | **⋯ → Steam Library…** brings in your games with hours played and box art, and later updates them ([needs your own server](#cover-art)) |
| Move from wishlist to collection | Open the item and choose **Move to Collection**. For several, select them and use **To Collection** in the bar (or **Move to Collection** in the summary panel). They count as added that day, and **Undo** puts them back |
| Several at once | ⌘/Ctrl- or Shift-click on desktop, then use the bar at the bottom; **⋯ → Select Items** on phones |
| Delete | ⌫ or the Delete button — then **Undo** in the message that appears (or ⌘/Ctrl-Z) |
| Keyboard | `/` search · `⌘K` or `Ctrl-K` add something (`N` too) · arrows move · `Enter` open · `F` favorite · Esc close |
| Import | **⋯ → Import Collection…** with a CSV exported from Discogs (music), iCollect Everything (movies), PriceCharting or GAMEYE (games), or with Crate's own spreadsheet export from either app (cover art isn't included). Discogs folders become genres (except ones named after a format, such as "CDs", which become shelves), and your own Discogs fields (price paid, seller…) go into the notes. A Discogs wantlist export goes to your wishlist, and so do the wishlist games in a GAMEYE export. Re-importing skips items already there, also records you scanned in Crate yourself |

### Your data

Stored in the browser on each device (IndexedDB) — unless you [host Crate on your NAS](#host-it-on-your-nas), your collection isn't uploaded anywhere (cover and track list lookups are the only things that go out; see below). Because browsers can clear site data, use **⋯ → Back Up Collection** now and then; the backup file includes cover art and restores with **⋯ → Restore from Backup…**.

---

## Host it on your NAS

Optional. A small server (Python and SQLite, no other dependencies) keeps one collection on your NAS and serves the web app, so every phone, tablet and computer that opens it sees the same items and covers. Each device still keeps a full copy and syncs when it can reach the NAS.

You need a NAS that runs Docker containers (on Synology, **Container Manager**; on QNAP, **Container Station**).

**With the installer.** `./scripts/build-installer.sh` makes `build/Install Crate.zip`, one file with everything in it, which you can also give to someone who doesn't have this repo.

- **From a Mac:** turn on SSH in the NAS's settings, unzip it and double-click **Install Crate.command**. It asks for the NAS's address and your sign-in there, a folder and a password for Crate, and opens Crate when it's done. If macOS blocks a downloaded copy, choose **Done**, then **Open Anyway** in System Settings → Privacy & Security.
- **On the NAS or any Linux computer with Docker:** `sh "Install Crate.command"`.

Run it again to change to a newer container or turn on automatic updates on a Crate that's already there. It copies the collection to `data/backups/` first, keeps your password and compose file, and goes back to the previous version if the new one doesn't start.

**Automatic updates.** A Crate from the installer follows this repository's `main` branch: every 5 minutes it looks for a new commit, tries it on the side, copies the database to `data/backups/before-update-…` (the last 5 are kept) and switches, which takes a second or two. A version that doesn't start is skipped and the one before it keeps running. `docker logs crate` says what happened. So whatever is merged to `main` runs on every such NAS within minutes.

- They need no account or key. If the repository is ever made private, each NAS needs a [fine-grained token](https://github.com/settings/personal-access-tokens/new) from its owner, for this repository only, with **Contents: Read-only**. The installer then asks for it and keeps it in `data/github-token`.
- To turn them on by hand, set `CRATE_UPDATES=jmbullard25/crate` in `.env`; to turn them off, make it empty. Then run `docker compose up -d`.
- They cover `web/` and `server/`. Changes to `server/run.py`, the `Dockerfile` or `compose.yaml` need the installer or a rebuild.

**By hand:**

1. Copy this repo to a folder on the NAS.
2. In that folder, copy `.env.example` to `.env` and choose a password. On Synology, also create an empty `data` folder.
3. Start it: `docker compose up -d --build`, or create a project from the folder in Container Manager.
4. On each device open `http://<your NAS>:8765` and enter the password.

To bring in a collection you already have in another copy of the web app, use **⋯ → Back Up Collection** there and **⋯ → Restore from Backup…** in the new one.

| | |
| --- | --- |
| Your data | `data/crate.db`, with a copy for each of the last 14 days it changed in `data/backups/` |
| Go back to a backup | Stop the container, replace `data/crate.db` with a backup, start it. Items a connected device still has are added back, so use **Stop Syncing Here** on each device first, and connect a fresh browser |
| Update | Automatic if you turned that on. Otherwise run a newer installer, or copy the new version over the old (keep `.env` and `data`), then `docker compose up -d --build` |
| Edits on two devices | Different fields of one item are both kept; for the same field, the last to sync wins. An item deleted on one device but edited on another is kept |

**Use HTTPS if you can.** Over plain `http://`, browsers don't let Crate install or open without a connection, and the password crosses your network unencrypted. Your NAS's reverse proxy with a certificate, or [Tailscale](https://tailscale.com/kb/1312/serve), fixes both. The address counts as a new site to the browser, so pick it before connecting your devices. Don't forward the port to the internet without HTTPS.

Without Docker, any computer with Python 3.11+ works: `CRATE_PASSWORD=… python3 server/crate_server.py`. Tests: `python3 -m unittest discover server`, and `node --test test/*.test.js` for the web app's parts.

---

## Cover art

Only sources that need no account or key — you choose every cover:

| Items | Source |
|---|---|
| Records, CDs, tapes | [MusicBrainz](https://musicbrainz.org) + [Cover Art Archive](https://coverartarchive.org) — your exact pressing first when the item came from Discogs. The web app also searches [Apple Music](https://performance-partners.apple.com/resources/documentation/itunes-store-web-service-search-api/), showing only albums whose artist and title match. With your own server and a Discogs token, [Discogs](https://www.discogs.com) comes first (see below) |
| VHS, DVD, Blu-ray | [Wikipedia](https://en.wikipedia.org) (the film's poster) |
| Video games | [libretro-thumbnails](https://github.com/libretro-thumbnails) box art, then with your own server the [LaunchBox Games Database](https://gamesdb.launchbox-app.com), then Wikipedia. The backs of boxes come from LaunchBox too (see below) |
| Consoles & accessories | [Wikimedia Commons](https://commons.wikimedia.org) photos and Wikipedia. The web app searches by console, color and edition separately, puts the closest match first and leaves out photos of something else. The drawings of consoles and controllers take their proportions from photos there, most of them by Evan Amos |

**A picture from anywhere (web app).** When none of these have it, open **Google Images** from the cover search, copy a picture and choose **paste it** (or press ⌘V). Nothing is sent to Google unless you open that link.

**Discogs (optional).** Discogs shows images only to signed-in apps. If you [host Crate on your NAS](#host-it-on-your-nas), create a personal access token in Discogs under Settings → Developers and enter it in **⋯ → Discogs Covers…**. Records imported from Discogs then get the cover of your exact pressing, and **Find Missing Cover Art…** can add them all at once. The server keeps the token in `data/discogs-token`, outside the database and its backups. [Discogs' API terms](https://support.discogs.com/hc/en-us/articles/360009334593) restrict how long its images may be kept and rule out commercial use, so check that they fit your use.

**Values from Discogs (web app).** With the same token, Crate can look up what Discogs suggests for your exact pressing in the condition you gave it: one at a time in an item, or all at once in **⋯ → Collection Value…**. Values you typed in stay. Collection Value also shows a low, median and high for everything: what Discogs estimates for your collection there, plus the values of your other items. Discogs has no suggestion for some pressings, and may want your seller settings filled in before it gives any. Games, films and hardware have no free price source that Crate can read. **Check Prices** on the item opens what it sold for on eBay and, for games and hardware, PriceCharting; type in the value you see. Nothing is sent there unless you open a link.

**Finding anything by name (web app).** **+**, or **⌘K** (**Ctrl-K**), opens one search for music, films, series, games and hardware. Arrows choose, **Enter** picks, Esc goes back. Pick what you have and Crate fills in the format, title, artist, director or console, year and cover. A format at the end narrows it down: "jaws dvd", "rumours cassette". Albums come from Discogs with [your own server](#host-it-on-your-nas) and token, where **Which one is yours?** then lets you choose the exact pressing, and otherwise from Apple Music or MusicBrainz. Films and series come from Wikipedia, which doesn't know what they were released on, so Crate asks. **Add by Hand** is for anything that isn't found, and **Console** and **Accessory** show the drawings to choose from.

**Finding a game by name (web app).** Needs [your own server](#host-it-on-your-nas). For games, the search looks through the 200,000 games in the [LaunchBox Games Database](https://gamesdb.launchbox-app.com) as you type, and fills in the title, console, year and cover of the one you pick. Add the console to narrow it down ("tetris nes") or choose it under **Games**; small misspellings are fine. A game that isn't there can still be typed in.

**Backs of game boxes (web app).** Needs [your own server](#host-it-on-your-nas). Open a game that has a cover and Crate adds a scan of the back of its box, the American one if there is one; swipe the cover to turn it over. LaunchBox can't be searched, so the first time the server downloads its list of games (115 MB, a minute or two) and keeps an index in `data/launchbox.db` (about 50 MB), renewed every month while it's used. Remove a back you don't want under Inserts & Extras and it stays away; your own photo can take its place. Digital games have no box.

**Steam (web app).** Needs [your own server](#host-it-on-your-nas) and a free [Steam Web API key](https://steamcommunity.com/dev/apikey), entered in **⋯ → Steam Library…** with your profile. The server keeps both in `data/steam-key`, outside the database and its backups. Updating adds new games and refreshes hours; a game you deleted from Crate comes back, since Steam still lists it. Steam gives apps no list of the DLC you own, only you: copy it from the page Crate links to, where you're signed in to Steam, and paste it. Nintendo, PlayStation and Xbox offer no such access, so those games are added by hand.

**Track lists (web app).** Your exact pressing comes from Discogs (with your own server and token) or MusicBrainz; otherwise the same album from Apple Music or MusicBrainz, marked as possibly different from your copy. Missing times are filled in from Apple Music. Opening an album that has no track list yet looks it up.

**Barcodes (web app).** Read on your device, with no account and no AI. Music is looked up on Discogs (with your own server and token), then MusicBrainz, and gets the cover of that release. Films and games come from [UPCitemdb](https://www.upcitemdb.com/), which needs [your own server](#host-it-on-your-nas) and allows 100 free lookups a day; Crate only asks it when the music sites don't know the barcode. Those have no exact cover, so use **Find Cover Art**. The camera needs an `https` address. Loose cartridges have no barcode.

Looking things up sends the item's title and artist/platform, what you type in a search, its Discogs number or its barcode to these sites; nothing else leaves your device, apart from syncing with your own server if you set one up.

## Mac app

### Build & run

```bash
./scripts/build-app.sh
open build/Crate.app
```

Only the Command Line Tools are needed (no Xcode). Drag `build/Crate.app` into `/Applications` to keep it.

**To give it to someone else**, run `./scripts/build-app.sh --share` and send them `build/Crate.zip`. It runs on Apple silicon and Intel Macs with macOS 15 or later. Their collection stays on their Mac. If you have an Apple Developer ID, the top of the script says how to have Apple notarize that copy. Otherwise macOS blocks it the first time they open it: they choose **Done**, then **Open Anyway** in System Settings → Privacy & Security.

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

## License

MIT; see [LICENSE](LICENSE). The barcode reader in `web/vendor/zxing-wasm/` keeps its own MIT license.
