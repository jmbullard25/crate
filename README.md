# Crate

A native macOS app for cataloguing physical media — vinyl, cassettes, CDs, 8-tracks, reel-to-reel, MiniDisc, VHS, DVD, Blu-ray, LaserDisc.

## Build & run

```bash
./scripts/build-app.sh
open build/Crate.app
```

Only the Command Line Tools are needed (no Xcode). Drag `build/Crate.app` into `/Applications` to keep it.

## Using it

| Do this | How |
| --- | --- |
| Add an item | ⌘N, or the **+** button. ⌥↩ adds and keeps the sheet open for the next one |
| Edit details | Select an item — the inspector on the right edits in place, auto-saved |
| Cover art | Drag an image onto the cover in the inspector, or right-click it to paste/choose |
| Favorite | ⌘L, the heart button, or right-click |
| Covers / list | ⌘1 / ⌘2 |
| Show/hide inspector | ⌥⌘I, or Space in the cover grid |
| Delete | ⌫ — undo with ⌘Z |
| Edit many at once | ⌘-click or ⇧-click several items, then set format/shelf in the inspector |
| Export | File → Export Collection as CSV (⇧⌘E) |

The sidebar builds itself: **Formats** and **Shelves** appear as soon as you have items in them.

## Your data

Stored in `~/Library/Application Support/Crate/` (File → Show Library in Finder):
- `library.json` — the whole collection, human-readable
- `Artwork/` — one JPEG per item

Back up that folder and you've backed up everything. Set `CRATE_LIBRARY_DIR` to point the app at a different folder.
