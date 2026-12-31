"""Crate server: keeps one shared collection in a SQLite database and serves the web app.

Python standard library only. Meant for a NAS or any always-on computer; see "Host it on your NAS" in the README.

  CRATE_PASSWORD  required; every device signs in with it
  CRATE_DATA      folder for crate.db and backups/   (default: ./data)
  CRATE_WEB       folder with the web app            (default: ../web)
  CRATE_PORT      default 8765

API (JSON; HTTP Basic auth, user "crate"):
  GET    /api/info                 {"app": "crate-server", "version": 1}   (no password needed)
  GET    /api/changes?since=REV    {"library", "rev", "more", "items": [...]}
  POST   /api/changes              {"items": [{"id", "set": {changed fields}} or {"id", "deleted": true}]}
  GET / PUT / DELETE  /api/artwork/ID
  GET / PUT  /api/picture/ID           your own pictures of inserts and gatefolds, named in the items' "extras"; they never change
  GET    /api/apple-music?term=TEXT    Apple's album search (iPhones can't ask it directly)
  GET    /api/apple-music?album=ID     that album's songs
  GET / PUT / DELETE  /api/discogs     {"connected"}; PUT {"token"} checks and keeps a Discogs token (never sent back)
  GET    /api/discogs/release/ID          {"url", "images": [{"thumb", "type", "key", "width", "height"}], "tracks": [{"position", "title", "duration", "artist"}],
                                          "formats": [{"name", "text", "qty", "descriptions": []}], "gatefold": whether it says so anywhere}
  GET    /api/discogs/release/ID/image/N  the full-size image, N counting from 0
  GET    /api/discogs/release/ID/pressings  {"pressings": [ID, ...]}  up to 8 others of the album on vinyl, gatefolds first
  GET    /api/discogs/release/ID/prices   {"currency", "prices": {"mint": cents, "nearMint": cents, ...}}  what Discogs suggests for each grade
  GET    /api/discogs/collection           {"currency", "low", "median", "high", "records"}  what past sales say your Discogs collection is worth, in cents
  GET    /api/discogs/barcode/DIGITS      {"results": [{"id", "title", "year", "country", "format", "label", "catno", "genre", "style", "thumb"}]}
  GET    /api/products/DIGITS             {"products": [{"title", "category"}]}  what shops call it, for films and games
  GET / PUT / DELETE  /api/steam       {"connected"}; PUT {"key", "profile"} checks and keeps a Steam Web API key (never sent back)
  GET    /api/steam/games              {"games": [{"id", "name", "minutes"}]}  what that account owns; Steam leaves out DLC
  GET    /api/steam/apps?ids=1,2,3     {"apps": [{"id", "name", "type", "parent", "year"}]}  up to 100 at once
  GET    /api/steam/cover/ID           the game's box art
  GET    /api/box-backs?title=TEXT&console=TEXT  {"ready", "backs": [{"file", "region", "redrawn"}]}  scans of the back of a game's box; the
                                       console by LaunchBox's name. Not ready while the list is on its way, which takes a minute the first time
  GET    /api/box-backs/image/FILE     one of those scans, or the front of a box
  GET    /api/games?q=TEXT&console=TEXT  {"ready", "games": [{"title", "console", "year", "maker", "front", "fit"}]}  games by name, best first; the
                                       console is optional. See LaunchBox.search for what fit says
  GET    /api/shop?url=PAGE            {"name", "photos": [{"url", "label"}]}  what a shop's or maker's page sells, the main photo first
  GET    /api/shop/photo?url=PHOTO     one of those photos
                                       Both only go to https addresses on the internet, never to one at home

Every change to an item gives it the next revision number, so a device only asks for what's new since its last one.
Devices send only the fields that changed: edits to different fields of one item, made on two devices, both survive.
"""
import base64
import difflib
import hashlib
import hmac
import http.client
import ipaddress
import json
import os
import re
import socket
import sqlite3
import ssl
import sys
import threading
import time
import unicodedata
import urllib.error
import urllib.request
import uuid
import zipfile
from datetime import datetime, timezone
from html.parser import HTMLParser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, quote, urlencode, urljoin, urlsplit
from xml.etree import ElementTree

PAGE = 1000
MAX_JSON = 32 * 1024 * 1024
MAX_ARTWORK = 10 * 1024 * 1024
KEEP_BACKUPS = 14
UUID_RE = re.compile(r"[0-9A-F]{8}(-[0-9A-F]{4}){3}-[0-9A-F]{12}")

TEXT = ("title", "artist", "label", "catalogNumber", "barcode", "genre", "location", "notes", "tracks", "copies", "dlc", "valued", "pressing", "vinylColor", "extras",
        "originality", "mods")
DEFAULTS = {**dict.fromkeys(TEXT, ""), "format": "other", "year": None, "condition": "unknown",
            "sleeveCondition": "unknown", "discogsID": None, "steamID": None, "playMinutes": 0, "pricePaid": None, "value": None, "rating": 0, "isFavorite": False, "isWishlist": False}


class BadRequest(Exception):
    pass


def whole_second(value):
    """Dates are kept to the second, which is what the Mac app's library file stores."""
    try:
        d = datetime.fromisoformat(value)
        if d.tzinfo is None:
            d = d.replace(tzinfo=timezone.utc)
        d = d.astimezone(timezone.utc)
    except (TypeError, ValueError, OverflowError):
        raise BadRequest("dateAdded isn't a date")
    return d.strftime("%Y-%m-%dT%H:%M:%S.000Z") if d.year >= 1000 else d.isoformat()[:19] + ".000Z"


def clean(fields):
    """Checks types, so one misbehaving device can't store something the others can't read."""
    if not isinstance(fields, dict):
        raise BadRequest("set must be an object")
    out = {}
    for key, v in fields.items():
        if key in TEXT or key in ("format", "condition", "sleeveCondition"):
            ok = isinstance(v, str)
            if ok:
                v = v.encode("utf-8", "replace").decode()  # half a surrogate pair can't be stored
        elif key in ("year", "discogsID", "steamID"):
            ok = v is None or (type(v) is int and 0 < v < 2**53)
        elif key in ("pricePaid", "value"):
            ok = v is None or (type(v) is int and 0 <= v < 2**53)  # in cents
        elif key == "playMinutes":
            ok = type(v) is int and 0 <= v < 2**53
        elif key == "rating":
            ok = type(v) is int and 0 <= v <= 5
        elif key in ("isFavorite", "isWishlist"):
            ok = isinstance(v, bool)
        elif key == "dateAdded":
            v, ok = whole_second(v), True
        else:
            continue  # unknown to this version
        if not ok:
            raise BadRequest(f"{key} has the wrong type")
        out[key] = v
    return out


def item_id(value):
    value = value.upper() if isinstance(value, str) else ""
    if not UUID_RE.fullmatch(value):
        raise BadRequest("id must be a UUID")
    return value


class Library:
    def __init__(self, folder):
        self.folder = Path(folder)
        self.folder.mkdir(parents=True, exist_ok=True)
        self.lock = threading.Lock()
        self.db = sqlite3.connect(self.folder / "crate.db", check_same_thread=False, isolation_level=None)
        self.db.executescript("""
            CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value) WITHOUT ROWID;
            CREATE TABLE IF NOT EXISTS items (
                id TEXT PRIMARY KEY, rev INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0,
                data TEXT NOT NULL, artwork TEXT);
            CREATE INDEX IF NOT EXISTS items_rev ON items (rev);
            CREATE TABLE IF NOT EXISTS artwork (id TEXT PRIMARY KEY, image BLOB NOT NULL);
            CREATE TABLE IF NOT EXISTS pictures (id TEXT PRIMARY KEY, used INTEGER NOT NULL, image BLOB NOT NULL);
        """)
        self.db.execute("INSERT OR IGNORE INTO meta VALUES ('library', ?), ('rev', 0)", (str(uuid.uuid4()),))
        self.library = self.db.execute("SELECT value FROM meta WHERE key = 'library'").fetchone()[0]

    def transaction(self):
        return _Transaction(self)

    def _rev(self):
        return self.db.execute("SELECT value FROM meta WHERE key = 'rev'").fetchone()[0]

    def _next_rev(self):
        return self.db.execute("UPDATE meta SET value = value + 1 WHERE key = 'rev' RETURNING value").fetchone()[0]

    @staticmethod
    def _public(row):
        id_, rev, deleted, data, artwork = row
        if deleted:
            return {"id": id_, "rev": rev, "deleted": True}
        return {"id": id_, "rev": rev, "data": json.loads(data), "artwork": artwork}

    def _get(self, id_):
        return self.db.execute("SELECT id, rev, deleted, data, artwork FROM items WHERE id = ?", (id_,)).fetchone()

    def changes(self, since):
        with self.transaction():
            rows = self.db.execute("SELECT id, rev, deleted, data, artwork FROM items WHERE rev > ? ORDER BY rev LIMIT ?",
                                   (since, PAGE + 1)).fetchall()
            return {"library": self.library, "rev": self._rev(), "more": len(rows) > PAGE,
                    "items": [self._public(r) for r in rows[:PAGE]]}

    def apply(self, changes):
        """All or nothing. Returns each item as it now stands."""
        if not isinstance(changes, list) or not all(isinstance(c, dict) for c in changes):
            raise BadRequest("items must be a list of objects")
        parsed = [(item_id(c.get("id")), None if c.get("deleted") is True else clean(c.get("set"))) for c in changes]
        out = []
        with self.transaction():
            for id_, fields in parsed:
                row = self._get(id_)
                if fields is None:
                    if row and not row[2]:
                        # The details stay, so an edit still on its way from another device can bring the item back.
                        self.db.execute("UPDATE items SET deleted = 1, artwork = NULL, rev = ? WHERE id = ?", (self._next_rev(), id_))
                        self.db.execute("DELETE FROM artwork WHERE id = ?", (id_,))
                    out.append({"id": id_, "deleted": True})
                    continue
                before = json.loads(row[3]) if row else {**DEFAULTS, "dateAdded": whole_second(datetime.now(timezone.utc).isoformat())}
                after = {**before, **fields}
                if not row or row[2] or after != before:
                    self.db.execute("""INSERT INTO items (id, rev, data) VALUES (?, ?, ?)
                                       ON CONFLICT (id) DO UPDATE SET rev = excluded.rev, data = excluded.data, deleted = 0""",
                                    (id_, self._next_rev(), json.dumps(after, ensure_ascii=False)))
                out.append(self._public(self._get(id_)))
        return {"library": self.library, "items": out}

    def get_artwork(self, id_):
        with self.transaction():
            row = self.db.execute("SELECT image FROM artwork WHERE id = ?", (id_,)).fetchone()
        return row and row[0]

    def set_artwork(self, id_, image):
        """Returns the new artwork version (None once removed), or False if there's no such item."""
        version = hashlib.sha256(image).hexdigest()[:16] if image else None
        with self.transaction():
            row = self._get(id_)
            if not row or row[2]:
                return False
            if row[4] != version:
                if image:
                    self.db.execute("INSERT OR REPLACE INTO artwork VALUES (?, ?)", (id_, image))
                else:
                    self.db.execute("DELETE FROM artwork WHERE id = ?", (id_,))
                self.db.execute("UPDATE items SET artwork = ?, rev = ? WHERE id = ?", (version, self._next_rev(), id_))
        return version

    def get_picture(self, id_):
        with self.transaction():
            row = self.db.execute("SELECT image FROM pictures WHERE id = ?", (id_,)).fetchone()
        return row and row[0]

    def add_picture(self, id_, image):
        with self.transaction():
            self.db.execute("INSERT OR IGNORE INTO pictures VALUES (?, ?, ?)", (id_, int(time.time()), image))

    def forget_pictures(self, days=30):
        """Drops pictures that no item has anymore. Not at once: an item deleted by mistake may come back."""
        with self.transaction():
            now = int(time.time())
            self.db.execute("""UPDATE pictures SET used = ? WHERE EXISTS
                (SELECT 1 FROM items WHERE deleted = 0 AND instr(items.data, pictures.id))""", (now,))
            self.db.execute("DELETE FROM pictures WHERE used < ?", (now - days * 86400,))

    def backup(self):
        """One copy a day, if anything changed since the last one."""
        folder = self.folder / "backups"
        folder.mkdir(exist_ok=True)
        target = folder / f"crate-{datetime.now():%Y-%m-%d}.db"
        with self.lock:
            rev = self._rev()
            last = self.db.execute("SELECT value FROM meta WHERE key = 'backup_rev'").fetchone()
            if target.exists() or rev == (last[0] if last else 0):
                return
            partial = target.with_suffix(".partial")
            partial.unlink(missing_ok=True)
            self.db.execute("VACUUM INTO ?", (str(partial),))
            partial.rename(target)
            self.db.execute("INSERT OR REPLACE INTO meta VALUES ('backup_rev', ?)", (rev,))
        for old in sorted(folder.glob("crate-*.db"))[:-KEEP_BACKUPS]:
            old.unlink()


class LookupFailed(Exception):
    """status is what the device gets; never 401, which would mean its own password is wrong."""
    def __init__(self, status, message):
        super().__init__(message)
        self.status = status


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *_):
        return None  # a redirect must not carry the token to another site


def tracklist(entries):
    """Discogs' track list as plain rows. Headings ("Bonus Tracks") and the names of medleys have no position."""
    rows = []
    for t in entries or []:
        artists = "".join(f"{a.get('anv') or a.get('name') or ''} {a.get('join') or ''} " for a in t.get("artists") or [])
        artists = re.sub(r"\s+,", ",", re.sub(r"\s+", " ", re.sub(r"\*| \(\d+\)(?= )", "", artists))).strip(" ,")
        rows.append({"position": str(t.get("position") or ""), "title": str(t.get("title") or ""),
                     "duration": str(t.get("duration") or ""), "artist": artists})
        rows += tracklist(t.get("sub_tracks"))
    return rows


class Discogs:
    """Looks up covers of exact pressings. The token lives in its own file: not in the database, so not in backups."""
    API = "https://api.discogs.com"
    IMAGES = "https://i.discogs.com/"
    GAP = 1.1  # seconds between API requests; Discogs allows 60 a minute

    def __init__(self, folder):
        self.file = Path(folder) / "discogs-token"
        self.lock = threading.Lock()
        self.next = 0
        self.estimate = (0, None)  # (time, answer)
        self.releases = {}  # id -> (time, release), so choosing an image doesn't look the release up again
        self.opener = urllib.request.build_opener(_NoRedirect)

    def token(self):
        try:
            return self.file.read_text().strip()
        except FileNotFoundError:
            return ""

    def set_token(self, token):
        if not isinstance(token, str) or not re.fullmatch(r"[A-Za-z0-9]{20,100}", token):
            raise BadRequest("That doesn't look like a Discogs token.")
        self._api("/oauth/identity", token)
        keep_secret(self.file, token)
        self.estimate = (0, None)  # it may be another account's

    def forget(self):
        self.file.unlink(missing_ok=True)
        self.releases.clear()
        self.estimate = (0, None)

    def _get(self, url, headers, limit):
        request = urllib.request.Request(url, headers={"User-Agent": "CrateApp/1.0", **headers})
        try:
            with self.opener.open(request, timeout=20) as res:
                data = res.read(limit + 1)
        except urllib.error.HTTPError as e:
            e.close()
            if e.code == 401:
                raise LookupFailed(403, "Discogs didn't accept the token.")
            if e.code == 404:
                raise LookupFailed(404, "Not on Discogs.")
            raise LookupFailed(503 if e.code == 429 else 502, "Discogs is busy." if e.code == 429 else "Discogs had a problem.")
        except OSError:
            raise LookupFailed(502, "Couldn't reach Discogs.")
        if len(data) > limit:
            raise LookupFailed(502, "Discogs sent too much.")
        return data

    def _api(self, path, token):
        with self.lock:
            wait = self.next - time.monotonic()
            if wait > 0:
                time.sleep(wait)
            self.next = time.monotonic() + self.GAP
        try:
            return json.loads(self._get(self.API + path, {"Authorization": f"Discogs token={token}"}, 4 * 1024 * 1024))
        except ValueError:
            raise LookupFailed(502, "Discogs had a problem.")

    def _release(self, id_):
        token = self.token()
        if not token:
            raise LookupFailed(403, "No Discogs token yet.")
        at, release = self.releases.get(id_, (0, None))
        if release is None or time.monotonic() - at > 600:
            release = self._api(f"/releases/{id_}", token)
            if len(self.releases) > 200:
                self.releases.clear()
            self.releases[id_] = (time.monotonic(), release)
        return release

    def _images(self, id_):
        release = self._release(id_)
        images = [i for i in release.get("images") or [] if str(i.get("uri", "")).startswith(self.IMAGES)]
        return sorted(images, key=lambda i: i.get("type") != "primary")

    @staticmethod
    def image_key(uri):
        """Names an image, so that a device can remember what's on it. The start of the address is a signature, which may change."""
        return hashlib.sha256(uri.split("/w:")[-1].partition("/")[2].encode() or uri.encode()).hexdigest()[:12]

    def release(self, id_):
        release = self._release(id_)
        return {"gatefold": bool(re.search(r"gate[ -]?fold", f"{release.get('notes')} {release.get('formats')}", re.I)),
                "url": f"https://www.discogs.com/release/{id_}",
                "images": [{"thumb": i.get("uri150") or i["uri"], "type": i.get("type", ""), "key": self.image_key(i["uri"]),
                            "width": i.get("width"), "height": i.get("height")} for i in self._images(id_)[:40]],
                "tracks": tracklist(self._release(id_).get("tracklist")),
                "formats": [{**{k: str(f.get(k) or "") for k in ("name", "text", "qty")}, "descriptions": [str(d) for d in f.get("descriptions") or []]}
                            for f in self._release(id_).get("formats") or [] if isinstance(f, dict)]}

    def pressings(self, id_):
        """Other vinyl pressings of the same album: the ones called gatefolds first, then from the same country, then the newest."""
        release = self._release(id_)
        master = release.get("master_id")
        if type(master) is not int or master <= 0:
            return {"pressings": []}
        found = self._api(f"/masters/{master}/versions?{urlencode({'format': 'Vinyl', 'per_page': 100})}", self.token())
        versions = [v for v in found.get("versions") or [] if isinstance(v, dict) and type(v.get("id")) is int and v["id"] != id_ and v.get("thumb")]
        newest = sorted(versions, key=lambda v: str(v.get("released") or ""), reverse=True)
        best = sorted(newest, key=lambda v: (not re.search(r"\bgat(e[ -]?fold)?\b", str(v.get("format")), re.I), v.get("country") != release.get("country")))
        return {"pressings": [v["id"] for v in best[:8]]}

    def barcode(self, code):
        """The releases with this barcode. A UPC may be filed with or without the leading zero that makes it an EAN."""
        token = self.token()
        if not token:
            raise LookupFailed(403, "No Discogs token yet.")
        for number in [code, "0" + code] if len(code) == 12 else [code]:
            query = urlencode({"type": "release", "barcode": number, "per_page": 15})
            found = self._api(f"/database/search?{query}", token)
            results = [r for r in found.get("results") or [] if isinstance(r, dict) and type(r.get("id")) is int]
            if results:
                break
        listed = lambda v: [str(x) for x in v] if isinstance(v, list) else []
        return {"results": [{"id": r["id"], **{k: str(r.get(k) or "") for k in ("title", "year", "country", "catno", "thumb")},
                             **{k: listed(r.get(k)) for k in ("format", "genre", "style")},
                             "label": next(iter(listed(r.get("label"))), "")} for r in results]}

    GRADES = {"Mint (M)": "mint", "Near Mint (NM or M-)": "nearMint", "Very Good Plus (VG+)": "veryGoodPlus", "Very Good (VG)": "veryGood",
              "Good Plus (G+)": "goodPlus", "Good (G)": "good", "Fair (F)": "fair", "Poor (P)": "poor"}

    def prices(self, id_):
        """What Discogs suggests for each grade; nothing for a pressing it knows too little about."""
        token = self.token()
        if not token:
            raise LookupFailed(403, "No Discogs token yet.")
        found = self._api(f"/marketplace/price_suggestions/{id_}", token)
        prices, currency = {}, ""
        for name, grade in self.GRADES.items():
            price = found.get(name) if isinstance(found, dict) else None
            value = price.get("value") if isinstance(price, dict) else None
            if type(value) in (int, float) and 0 <= value < 1e9:
                prices[grade], currency = round(value * 100), str(price.get("currency") or "")
        return {"currency": currency, "prices": prices}

    def collection(self):
        """The low, median and high that Discogs shows for the collection of the token's owner."""
        token = self.token()
        if not token:
            raise LookupFailed(403, "No Discogs token yet.")
        at, answer = self.estimate
        if answer and time.monotonic() - at < 600:
            return answer
        name = self._api("/oauth/identity", token).get("username")
        if not isinstance(name, str) or not name:
            raise LookupFailed(502, "Discogs had a problem.")
        user = "/users/" + quote(name, safe="")
        found = self._api(user + "/collection/value", token)
        answer = {"currency": "USD", "records": self._api(user, token).get("num_collection")}
        for theirs, ours in (("minimum", "low"), ("median", "median"), ("maximum", "high")):
            # Text such as "$1,134.72", in the account's currency.
            m = re.fullmatch(r"\s*([^\d\s]*)\s*([\d,]+(?:\.\d{1,2})?)\s*", str(found.get(theirs)))
            if not m:
                raise LookupFailed(502, "Discogs has no estimate for your collection.")
            if m[1] != "$":
                answer["currency"] = m[1] or "another currency"
            answer[ours] = round(float(m[2].replace(",", "")) * 100)
        if type(answer["records"]) is not int:
            answer["records"] = None
        self.estimate = (time.monotonic(), answer)
        return answer

    def image(self, id_, n):
        images = self._images(id_)
        if n >= len(images):
            raise LookupFailed(404, "No such image.")
        return self._get(images[n]["uri"], {}, MAX_ARTWORK)


def keep_secret(file, text):
    partial = file.with_suffix(".partial")
    partial.unlink(missing_ok=True)
    with open(os.open(partial, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "w") as f:
        f.write(text)
    partial.replace(file)


class Steam:
    """The owner's Steam games. Their key lives in its own file, like the Discogs token."""
    API = "https://api.steampowered.com"
    IMAGES = "https://shared.akamai.steamstatic.com/store_item_assets/"
    TYPES = {0: "game", 4: "dlc"}  # the ones Crate cares about
    ID = re.compile(r"7656119[0-9]{10}")

    def __init__(self, folder):
        self.file = Path(folder) / "steam-key"
        self.apps = {}  # id -> (what the app gets, where its cover is)

    def account(self):
        try:
            return json.loads(self.file.read_text())
        except (FileNotFoundError, ValueError):
            return None

    def connect(self, key, profile):
        key, profile = (v.strip() if isinstance(v, str) else "" for v in (key, profile))
        if not re.fullmatch(r"[0-9A-Fa-f]{32}", key):
            raise BadRequest("That doesn't look like a Steam key. It has 32 letters and digits.")
        # A profile's address, its custom name, or the 17-digit number.
        name = re.sub(r"^(https?://)?(www\.)?steamcommunity\.com/(id|profiles)/", "", profile).split("/")[0].split("?")[0]
        if not re.fullmatch(r"[A-Za-z0-9_-]{2,64}", name):
            raise BadRequest("That doesn't look like a Steam profile.")
        if not self.ID.fullmatch(name):
            found = self._api("ISteamUser/ResolveVanityURL/v1", {"key": key, "vanityurl": name})
            name = str(found.get("steamid") or "")
            if not self.ID.fullmatch(name):
                raise LookupFailed(404, "Steam has no profile with that name.")
        else:
            found = self._api("ISteamUser/GetPlayerSummaries/v2", {"key": key, "steamids": name})
            if not found.get("players"):
                raise LookupFailed(404, "Steam has no profile with that number.")
        keep_secret(self.file, json.dumps({"key": key, "steamid": name}))

    def forget(self):
        self.file.unlink(missing_ok=True)

    def _get(self, url, limit):
        # Errors never mention the address, because the key is in it.
        request = urllib.request.Request(url, headers={"User-Agent": "CrateApp/1.0"})
        try:
            with urllib.request.build_opener(_NoRedirect).open(request, timeout=30) as res:
                data = res.read(limit + 1)
        except urllib.error.HTTPError as e:
            e.close()
            if e.code in (401, 403):
                raise LookupFailed(403, "Steam didn't accept the key.")
            if e.code == 404:
                raise LookupFailed(404, "Not on Steam.")
            raise LookupFailed(503 if e.code == 429 else 502, "Steam is busy. Try again in a few minutes." if e.code == 429 else "Steam had a problem.")
        except OSError:
            raise LookupFailed(502, "Couldn't reach Steam.")
        if len(data) > limit:
            raise LookupFailed(502, "Steam sent too much.")
        return data

    def _api(self, path, query):
        try:
            found = json.loads(self._get(f"{self.API}/{path}/?{urlencode(query)}", 32 * 1024 * 1024))["response"]
            if isinstance(found, dict):
                return found
        except (ValueError, KeyError, TypeError):
            pass
        raise LookupFailed(502, "Steam had a problem.")

    def games(self):
        account = self.account()
        if not account:
            raise LookupFailed(403, "Steam isn't connected yet.")
        # Free games only count once played. Steam hides some games it knows little about unless asked not to.
        found = self._api("IPlayerService/GetOwnedGames/v1", {"key": account["key"], "steamid": account["steamid"], "include_appinfo": "true",
                                                              "include_played_free_games": "true", "skip_unvetted_apps": "false"})
        if "games" not in found and not found.get("game_count") == 0:
            raise LookupFailed(409, "Steam keeps this library private. In Steam, under Privacy Settings, set Game details to Public.")
        return {"games": [{"id": g["appid"], "name": str(g.get("name") or ""), "minutes": max(0, int(g.get("playtime_forever") or 0))}
                          for g in found.get("games") or [] if type(g.get("appid")) is int]}

    def describe(self, ids):
        """What each of these is. Needs no key. Steam answers for things no longer sold too, but not always."""
        wanted = [i for i in ids if i not in self.apps]
        if wanted:
            ask = {"ids": [{"appid": i} for i in wanted], "context": {"language": "english", "country_code": "US"},
                   "data_request": {"include_assets": True, "include_release": True}}
            found = self._api("IStoreBrowseService/GetItems/v1", {"input_json": json.dumps(ask, separators=(",", ":"))})
            if len(self.apps) > 20_000:
                self.apps.clear()
            for item in found.get("store_items") or []:
                if type(item.get("appid")) is not int or item.get("success") != 1:
                    continue
                release, assets = item.get("release") or {}, item.get("assets") or {}
                when = release.get("original_release_date") or release.get("steam_release_date")
                art = assets.get("library_capsule") or assets.get("header")
                self.apps[item["appid"]] = ({
                    "id": item["appid"], "name": str(item.get("name") or ""), "type": self.TYPES.get(item.get("type", 0), "other"),
                    "parent": (item.get("related_items") or {}).get("parent_appid"),
                    "year": datetime.fromtimestamp(when, timezone.utc).year if type(when) is int and 0 < when < 2**32 else None,
                }, str(assets.get("asset_url_format") or "").replace("${FILENAME}", art) if art else "")
        return {"apps": [self.apps[i][0] for i in ids if i in self.apps]}

    def cover(self, id_):
        self.describe([id_])
        path = self.apps.get(id_, (None, ""))[1]
        # Games Steam no longer describes usually still have their art in the old place.
        image = self._get(self.IMAGES + (path or f"steam/apps/{id_}/library_600x900.jpg"), MAX_ARTWORK)
        if not image_type(image):
            raise LookupFailed(502, "Steam sent something that isn't an image.")
        return image


APPLE_MUSIC = "https://itunes.apple.com"


def apple_music(path, query):
    """Asked with an iPhone's browser, Apple redirects these to its Music app, so the server asks instead."""
    request = urllib.request.Request(f"{APPLE_MUSIC}/{path}?{urlencode(query)}", headers={"User-Agent": "CrateApp/1.0"})
    try:
        with urllib.request.build_opener(_NoRedirect).open(request, timeout=20) as res:
            found = json.loads(res.read(4 * 1024 * 1024))
        return {"results": [r for r in found["results"] if isinstance(r, dict)]}
    except urllib.error.HTTPError as e:
        e.close()
        raise LookupFailed(503 if e.code in (403, 429) else 502, "Apple Music is busy.")
    except (OSError, ValueError, KeyError, TypeError):
        raise LookupFailed(502, "Couldn't reach Apple Music.")


class Products:
    """What shops call the thing with a barcode, from UPCitemdb: free without an account, up to 100 lookups a day."""
    URL = "https://api.upcitemdb.com/prod/trial/lookup"

    def __init__(self):
        self.known = {}  # barcode -> products, so scanning something again doesn't use up a lookup

    def find(self, code):
        if code not in self.known:
            products = self._ask(code)
            if len(self.known) >= 1000:
                self.known.clear()
            self.known[code] = products
        return {"products": self.known[code]}

    def _ask(self, code):
        request = urllib.request.Request(f"{self.URL}?{urlencode({'upc': code})}", headers={"User-Agent": "CrateApp/1.0", "Accept": "application/json"})
        try:
            with urllib.request.build_opener(_NoRedirect).open(request, timeout=20) as res:
                items = json.loads(res.read(4 * 1024 * 1024)).get("items") or []
            return [{"title": str(i["title"]), "category": str(i.get("category") or "")} for i in items[:5] if i.get("title")]
        except urllib.error.HTTPError as e:
            with e:
                if e.code == 404:
                    return []
                if e.code == 429:
                    today = b"EXCEED_LIMIT" in e.read(10_000)
                    raise LookupFailed(503, "UPCitemdb’s free lookups are used up for today." if today else "UPCitemdb is busy. Try again in a minute.")
            raise LookupFailed(502, "UPCitemdb had a problem.")
        except (OSError, ValueError, AttributeError, TypeError):
            raise LookupFailed(502, "Couldn't reach UPCitemdb.")


class _Page(HTMLParser):
    """What a page says about itself for search engines and link previews."""
    def __init__(self):
        super().__init__()
        self.meta, self.data, self.title, self._in = {}, [], "", None

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "meta":
            name, content = attrs.get("property") or attrs.get("name") or attrs.get("itemprop"), attrs.get("content")
            if name and content:
                self.meta.setdefault(name.lower(), []).append(content)
        elif tag == "title" and not self.title:
            self._in = "title"
        elif tag == "script" and (attrs.get("type") or "").lower() == "application/ld+json":
            self._in = "data"
            self.data.append("")

    def handle_endtag(self, tag):
        self._in = None

    def handle_data(self, text):
        if self._in == "title":
            self.title += text
        elif self._in == "data":
            self.data[-1] += text


class Shop:
    """Reads the name and photos of a product off its page. Which page is up to whoever is signed in, so this never goes to anything
    but a public address: otherwise it would be a way into the network at home."""
    PAGE, PHOTO = 6 * 1024 * 1024, 25 * 1024 * 1024
    MOST = 12  # photos

    def page(self, url):
        data, url, kind = self._get(url, self.PAGE, "text/html,application/xhtml+xml")
        if "html" not in kind:
            raise LookupFailed(502, "That link isn't a web page.")
        charset = re.search(r"charset=[\"']?([\w-]+)", kind)
        try:
            text = data.decode(charset[1] if charset else "utf-8", "replace")
        except LookupError:
            text = data.decode("utf-8", "replace")
        page = _Page()
        page.feed(text)
        said = lambda *names: next((v for n in names for v in page.meta.get(n, [])), "")
        product = next(self._products(page.data), {})
        name, photos = product.get("name"), []
        if "cdn.shopify.com" in text or "/cdn/shop/" in text:
            name, photos = self._shopify(url) or (name, photos)
        photos += [(p, "") for p in self._pictures(product.get("image"))]
        photos += [(p, "") for key in ("og:image:secure_url", "og:image", "twitter:image", "image") for p in page.meta.get(key, [])]
        seen, found = set(), []
        for photo, label in photos:
            photo = re.sub(r"^http:", "https:", urljoin(url, photo.strip()))
            parts = urlsplit(photo)
            same = parts.path.rsplit("/", 1)[-1]  # shops give one photo several addresses
            if parts.scheme == "https" and same not in seen and len(photo) <= 2000:
                seen.add(same)
                found.append({"url": photo, "label": label})
        name = name if isinstance(name, str) and name.strip() else said("og:title", "twitter:title") or page.title
        return {"name": " ".join(name.split())[:300], "photos": found[:self.MOST]}

    def photo(self, url):
        return self._get(url, self.PHOTO, "image/webp,image/png,image/jpeg")[0]

    @staticmethod
    def _products(blocks):
        def walk(node, depth=0):
            if isinstance(node, list):
                for one in node:
                    yield from walk(one, depth)
            elif isinstance(node, dict) and depth < 4:
                kinds = node.get("@type")
                if {"Product", "ProductGroup"} & {k for k in (kinds if isinstance(kinds, list) else [kinds]) if isinstance(k, str)}:
                    yield node
                for key in ("@graph", "mainEntity", "hasVariant"):
                    yield from walk(node.get(key), depth + 1)
        found = []
        for block in blocks:
            try:
                found += walk(json.loads(block, strict=False))
            except (ValueError, RecursionError):
                pass
        yield from sorted(found, key=lambda p: not p.get("image"))

    @classmethod
    def _pictures(cls, image):
        if isinstance(image, str):
            return [image]
        if isinstance(image, dict):
            return cls._pictures(image.get("url") or image.get("contentUrl"))
        return [p for one in image if isinstance(one, (str, dict)) for p in cls._pictures(one)] if isinstance(image, list) else []

    def _shopify(self, url):
        """Shops made with Shopify list every photo, and which color it shows. None if this isn't one after all."""
        handle = re.search(r"/products/([^/]+?)/?$", urlsplit(url).path)
        if not handle:
            return None
        try:
            product = json.loads(self._get(urljoin(url, f"/products/{handle[1]}.js"), self.PAGE, "application/json")[0])
            colors = {}
            for v in product.get("variants") or []:
                src = (v.get("featured_image") or {}).get("src")
                if src and len(product["variants"]) > 1:
                    colors.setdefault(urlsplit(src).path.rsplit("/", 1)[-1], str(v.get("title") or "")[:80])
            photos = [(str(p), colors.get(urlsplit(str(p)).path.rsplit("/", 1)[-1], "")) for p in product.get("images") or []]
            return str(product["title"]), sorted(photos, key=lambda p: not p[1])  # the ones of a color are of the thing itself
        except (LookupFailed, ValueError, KeyError, TypeError, AttributeError, RecursionError):
            return None

    def _get(self, url, limit, accept):
        """(what's there, its address in the end, its content type)."""
        for _ in range(6):
            try:
                parts = urlsplit(url)
                host, port = (parts.hostname or "").encode("idna").decode(), parts.port
            except ValueError:
                raise BadRequest("not a web address")
            if parts.scheme != "https" or not host or port not in (None, 443) or parts.username is not None:
                raise BadRequest("Only https links work.")
            path = quote(parts.path or "/", safe="/%:@!$&'()*+,;=~-._") + (f"?{quote(parts.query, safe=chr(37) + '/?:@!$&()*+,;=~-._')}" if parts.query else "")
            connection = self._connect(host)
            try:
                connection.request("GET", path, headers={"User-Agent": "CrateApp/1.0", "Accept": accept, "Accept-Language": "en", "Accept-Encoding": "identity"})
                res = connection.getresponse()
                if res.status in (301, 302, 303, 307, 308) and res.getheader("Location"):
                    url = urljoin(url, re.sub(r"^http:", "https:", res.getheader("Location")))
                    continue
                if res.status in (404, 410):
                    raise LookupFailed(404, "There's nothing at that link.")
                if res.status in (429, 503):
                    raise LookupFailed(503, "That site is busy. Try again in a minute.")
                if res.status != 200:
                    raise LookupFailed(502, "That site doesn't let Crate read it.")
                data = res.read(limit + 1)
            except (OSError, http.client.HTTPException):
                raise LookupFailed(502, "Couldn't reach that site.")
            finally:
                connection.close()
            if len(data) > limit:
                raise LookupFailed(502, "That site sent too much.")
            return data, url, (res.getheader("Content-Type") or "").lower()
        raise LookupFailed(502, "That link goes round in circles.")

    def _connect(self, host):
        """Connects to the very address that was checked: asked again, the name could lead somewhere else."""
        try:
            found = [ipaddress.ip_address(a[4][0].split("%")[0]) for a in socket.getaddrinfo(host, 443, type=socket.SOCK_STREAM)]
        except (OSError, ValueError):
            raise LookupFailed(502, "Couldn't find that site.")
        if not found or not all(self.public(a) for a in found):
            raise BadRequest("That address isn't on the internet.")
        address = str(sorted(found, key=lambda a: a.version)[0])  # not every Docker network has IPv6
        connection = http.client.HTTPSConnection(host, timeout=20, context=ssl.create_default_context())
        connection._create_connection = lambda _, *rest: socket.create_connection((address, 443), *rest)
        return connection

    @staticmethod
    def public(address):
        if address.version == 6:
            inner = address.ipv4_mapped or address.sixtofour or (address.teredo or [None])[-1]
            if inner or address in ipaddress.ip_network("64:ff9b::/96"):  # an IPv4 address in disguise
                return False
        return address.is_global and not address.is_multicast


class LaunchBox:
    """Games and the pictures of their boxes, from the LaunchBox Games Database. It has no way to search, only one large file with everything (115 MB,
    600 unpacked), so what's needed from it is kept in a small database of its own: not in crate.db, so not in backups. Nothing is fetched until it's needed."""
    LIST = "https://gamesdb.launchbox-app.com/Metadata.zip"
    IMAGES = "https://images.launchbox-app.com/"
    FILE = re.compile(r"(?:r2_)?[0-9a-fA-F-]{36}\.(?:jpe?g|png|webp)")
    KEEP = 30 * 86400  # seconds until the list is fetched again
    MAX_LIST = 1024 * 1024 * 1024
    BACKS = {"Box - Back": 0, "Box - Back - Reconstructed": 1}
    FRONTS = {"Box - Front": 0, "Box - Front - Reconstructed": 1, "Fanart - Box - Front": 1000}
    REGIONS = ("North America", "United States", "Canada", "World", "", "United Kingdom", "Europe", "Australia", "Oceania")  # whose box is shown, best first
    NOT_GAMES = ("ROM Hack", "DLC")
    SHORT = {"Nintendo Entertainment System": "nes famicom", "Super Nintendo Entertainment System": "snes super famicom", "Nintendo 64": "n64", "Nintendo GameCube": "game cube gc",
             "Nintendo Game Boy": "gameboy gb", "Nintendo Game Boy Color": "gameboy gbc", "Nintendo Game Boy Advance": "gameboy gba", "Sony Playstation": "ps1 psx psone",
             "Sony Playstation 2": "ps2", "Sony Playstation 3": "ps3", "Sony Playstation 4": "ps4", "Sony Playstation 5": "ps5", "Sony Playstation Vita": "ps vita",
             "Sega Genesis": "mega drive megadrive", "Commodore 64": "c64", "Windows": "pc"}  # what else people call them
    NUMERALS = ("ii", "iii", "iv", "v", "vi", "vii", "viii", "ix", "x", "xi", "xii", "xiii", "xiv", "xv", "xvi")
    MOST = 60

    def __init__(self, folder):
        self.file = Path(folder) / "launchbox.db"
        self.lock = threading.Lock()
        self.working = False
        self.failed = None  # when that last went wrong

    @staticmethod
    def words(title):
        """"The Legend of Zelda: A Link to the Past / Four Swords" is also written "... and Four Swords"."""
        plain = "".join(c for c in unicodedata.normalize("NFD", title.lower()) if not unicodedata.combining(c))
        return [w for w in re.split(r"[^a-z0-9]+", re.sub("['\u2019]", "", plain)) if w not in ("", "the", "a", "an", "and")]

    @classmethod
    def key(cls, title):
        return "".join(cls.words(title))

    @staticmethod
    def bare(title):
        """Without what's in brackets: "Airwolf (Acclaim)"."""
        return re.sub(r"\s*\([^)]*\)", "", title)

    def _open(self):
        """The list, or None while it's still being fetched."""
        try:
            age = time.time() - self.file.stat().st_mtime
        except FileNotFoundError:
            age = None
        if age is None or age > self.KEEP:
            with self.lock:
                recently = self.failed is not None and time.monotonic() - self.failed < 600
                if not self.working and not recently:
                    self.working = True
                    threading.Thread(target=self._refresh, daemon=True).start()
                elif age is None and not self.working:
                    raise LookupFailed(502, "Couldn't get the list of games from LaunchBox.")
            if age is None:
                return None
        return sqlite3.connect(f"{self.file.resolve().as_uri()}?mode=ro", uri=True)

    def search(self, text, console=""):
        """The games that go by this, the best known first: `fit` is 0 for those called exactly that, 1 for others with it in their name, 2 when a word
        is the console: "tetris nes", and 3 when it's only spelled much like that: "mario cart"."""
        words = self.words(text)[:12]
        db = self._open()
        if not db:
            return {"ready": False, "games": []}
        try:
            if len("".join(words)) < 2:
                return {"ready": True, "games": []}
            consoles = db.execute("SELECT console, name, words FROM consoles").fetchall()
            in_title, anywhere, named, rest, values = [], [], [], [], {"key": self._number(words), "run": "".join(words), "most": self.MOST}
            for n, w in enumerate(words):
                values[f"w{n}"] = f" {w}"
                there = f"(instr(search.words, :w{n}) OR instr(also, :w{n}))"
                in_title.append(there)
                on = [str(c) for c, _, called in consoles if f" {w} " in called]
                anywhere.append(f"({there} OR search.console IN ({','.join(on)}))" if on else there)
                if on:
                    named.append(f"search.console IN ({','.join(on)})")
                else:
                    rest.append(w)
            # "megaman" is Mega Man too.
            title = f"(({' AND '.join(in_title)}) OR instr(replace(search.words, ' ', ''), :run))"
            where = f"{title} OR ({' AND '.join(anywhere)})"
            if named and rest:
                where += f" OR (instr(replace(search.words, ' ', ''), :rest) AND {' AND '.join(named)})"
                values["rest"] = "".join(rest)
            only = ""
            if console:
                only = "AND search.console = :console"
                values["console"] = next((c for c, name, _ in consoles if name == console), -1)
            tables = "FROM search JOIN games USING (game) JOIN consoles ON consoles.console = search.console"
            rows = db.execute(f"""SELECT title, consoles.name, year, maker, front, min(CASE WHEN key = :key OR replace(search.words, ' ', '') = :run THEN how
                    WHEN {title} THEN 1 ELSE 2 END) AS fit, game
                {tables} WHERE ({where}) {only} GROUP BY game ORDER BY released DESC, fit, fame DESC, title LIMIT :most""", values).fetchall()
            if len(rows) < 5:
                # All words but one, or how a single one starts, and then what's spelled most like it.
                near = f"{' + '.join(f'({a})' for a in anywhere)} >= {len(words) - 1}" if len(words) > 1 else "instr(search.words, :start)"
                values["start"] = f" {words[0][:3]}"
                have, alike = {row[-1] for row in rows}, {}
                for *row, game, key in db.execute(f"SELECT title, consoles.name, year, maker, front, 3, game, key {tables} WHERE {near} {only} AND released ORDER BY fame DESC LIMIT 1500", values):
                    score = max(difflib.SequenceMatcher(None, key, q).ratio() for q in {values["key"], self._number(rest) or values["key"]})
                    if game not in have and score >= 0.75 and score > alike.get(game, (0,))[0]:
                        alike[game] = (score, (*row, game))
                rows += [row for _, row in sorted(alike.values(), key=lambda a: -round(a[0], 1))[:20]]  # of those about as close, the best known first
        finally:
            db.close()
        return {"ready": True, "games": [dict(zip(("title", "console", "year", "maker", "front", "fit"), row[:6])) for row in rows]}

    def backs(self, title, console):
        db = self._open()
        if not db:
            return {"ready": False, "backs": []}
        try:
            for name in dict.fromkeys((self.key(title), self.key(self.bare(title)))):
                # Games really called that, before those that are also known by it.
                rows = db.execute("""SELECT file, region, kind FROM backs JOIN names USING (game) WHERE console = ? AND name = ? AND how =
                    (SELECT min(how) FROM names WHERE console = ? AND name = ?) ORDER BY kind, backs.rowid LIMIT 50""", (console, name) * 2).fetchall()
                if rows:
                    return {"ready": True, "backs": [{"file": f, "region": r, "redrawn": bool(k)} for f, r, k in rows]}
        finally:
            db.close()
        return {"ready": True, "backs": []}

    def _refresh(self):
        archive, partial = self.file.with_suffix(".zip"), self.file.with_suffix(".partial")
        try:
            self._download(archive)
            partial.unlink(missing_ok=True)
            self._build(archive, partial)
            partial.replace(self.file)
            self.file.with_name("box-backs.db").unlink(missing_ok=True)  # what this was before it had more than backs
            self.failed = None
        except Exception as e:  # the old list, if there is one, stays
            self.failed = time.monotonic()
            print(f"LaunchBox's list of games: {e}", file=sys.stderr, flush=True)
        finally:
            archive.unlink(missing_ok=True)
            partial.unlink(missing_ok=True)
            self.working = False

    def _download(self, target):
        request = urllib.request.Request(self.LIST, headers={"User-Agent": "CrateApp/1.0"})
        size = 0
        with urllib.request.build_opener(_NoRedirect).open(request, timeout=60) as res, open(target, "wb") as out:
            while chunk := res.read(1024 * 1024):
                size += len(chunk)
                if size > self.MAX_LIST:
                    raise ValueError("too large")
                out.write(chunk)

    def _build(self, archive, target):
        db = sqlite3.connect(target, isolation_level=None)
        try:
            db.executescript("""PRAGMA journal_mode = OFF; PRAGMA synchronous = OFF; PRAGMA temp_store = MEMORY; BEGIN;
                CREATE TABLE games (game INTEGER PRIMARY KEY, console TEXT);
                CREATE TABLE called (game INTEGER, name TEXT, how INTEGER);
                CREATE TABLE backs (game INTEGER, file TEXT, region TEXT, kind INTEGER);
                CREATE TABLE about (game INTEGER PRIMARY KEY, title TEXT, year INTEGER, maker TEXT, fame INTEGER, released INTEGER);
                CREATE TABLE fronts (game INTEGER, file TEXT, place INTEGER);
                CREATE TABLE typed (game INTEGER, words TEXT, also TEXT, key TEXT, how INTEGER);""")
            with zipfile.ZipFile(archive) as z, z.open("Metadata.xml") as xml:
                for entry in self._entries(xml):
                    self._keep(db, entry)
            db.execute("COMMIT")
            db.executescript("""BEGIN;
                CREATE TABLE names (console TEXT, name TEXT, how INTEGER, game INTEGER, PRIMARY KEY (console, name, how, game)) WITHOUT ROWID;
                INSERT OR IGNORE INTO names SELECT console, name, how, game FROM called JOIN games USING (game)
                    WHERE name != '' AND game IN (SELECT game FROM backs);
                CREATE INDEX backs_game ON backs (game);
                CREATE TABLE consoles (console INTEGER PRIMARY KEY, name TEXT UNIQUE, words TEXT);
                INSERT INTO consoles (name) SELECT DISTINCT console FROM games ORDER BY console;
                CREATE TABLE search (game INTEGER, console INTEGER, words TEXT, also TEXT, key TEXT, how INTEGER);
                INSERT INTO search SELECT DISTINCT game, consoles.console, typed.words, also, key, how FROM typed JOIN about USING (game) JOIN games USING (game)
                    JOIN consoles ON name = games.console WHERE key != '';
                ALTER TABLE games RENAME TO old;
                CREATE TABLE games (game INTEGER PRIMARY KEY, title TEXT, year INTEGER, maker TEXT, fame INTEGER, released INTEGER, front TEXT);
                INSERT INTO games SELECT about.*, file FROM about LEFT JOIN (SELECT game, file, min(place) FROM fronts GROUP BY game) USING (game);
                DROP TABLE called; DROP TABLE old; DROP TABLE about; DROP TABLE fronts; DROP TABLE typed;""")
            db.executemany("UPDATE consoles SET words = ? WHERE console = ?", [
                (f" {' '.join(self.words(name))} {self.SHORT.get(name, '')} ", console) for console, name in db.execute("SELECT console, name FROM consoles").fetchall()])
            db.execute("COMMIT")
            db.execute("VACUUM")
            if not db.execute("SELECT 1 FROM names LIMIT 1").fetchone():
                raise ValueError("nothing in it")
        finally:
            db.close()

    @staticmethod
    def _entries(xml):
        """The entries one by one, each forgotten after its turn: all of them together don't fit in a NAS's memory."""
        events = ElementTree.iterparse(xml, events=("start", "end"))
        _, root = next(events)
        depth = 0
        for event, element in events:
            depth += 1 if event == "start" else -1
            if depth == 0 and event == "end":
                yield element
                root.clear()

    def _keep(self, db, entry):
        text = lambda tag: (entry.findtext(tag) or "").strip()
        game = text("DatabaseID")
        if entry.tag not in ("Game", "GameAlternateName", "GameImage") or not re.fullmatch(r"[0-9]{1,15}", game):
            return
        if entry.tag == "Game":
            name = text("Name")
            db.execute("INSERT OR IGNORE INTO games VALUES (?, ?)", (game, text("Platform")))
            db.executemany("INSERT INTO called VALUES (?, ?, ?)", [(game, self.key(name), 0), (game, self.key(self.bare(name)), 2)])
            if name and text("ReleaseType") not in self.NOT_GAMES and text("Platform") != "Pinball":
                year = re.match(r"(?:19|20)[0-9]{2}", text("ReleaseYear") or text("ReleaseDate"))
                fame = text("CommunityRatingCount")
                db.execute("INSERT OR IGNORE INTO about VALUES (?, ?, ?, ?, ?, ?)", (game, name, int(year[0]) if year else None, text("Publisher") or text("Developer"),
                                                                                    int(fame) if re.fullmatch(r"[0-9]{1,9}", fame) else 0, text("ReleaseType") in ("Released", "")))
                db.execute("INSERT INTO typed VALUES (?, ?, ?, ?, 0)", (game, *self._typed(name)))
        elif entry.tag == "GameAlternateName":
            name = text("AlternateName")
            db.execute("INSERT INTO called VALUES (?, ?, 1)", (game, self.key(name)))
            db.execute("INSERT INTO typed VALUES (?, ?, ?, ?, 1)", (game, *self._typed(name)))
        elif self.FILE.fullmatch(file := text("FileName")):
            kind, region = text("Type"), text("Region")
            if kind in self.BACKS:
                db.execute("INSERT INTO backs VALUES (?, ?, ?, ?)", (game, file, region, self.BACKS[kind]))
            elif kind in self.FRONTS:
                place = self.REGIONS.index(region) if region in self.REGIONS else len(self.REGIONS)
                db.execute("INSERT INTO fronts VALUES (?, ?, ?)", (game, file, place * 10 + self.FRONTS[kind]))

    @classmethod
    def _number(cls, words):
        """All in one, with a 7 for the VII in "Final Fantasy VII"."""
        return "".join(str(cls.NUMERALS.index(w) + 2) if n and w in cls.NUMERALS else w for n, w in enumerate(words))

    @classmethod
    def _typed(cls, name):
        """What a name is searched by: its words with a space before each, its numbers written the other way, and all in one."""
        words, also = cls.words(name), []
        for w in words[1:]:
            if w in cls.NUMERALS:
                also.append(str(cls.NUMERALS.index(w) + 2))
            elif w in map(str, range(2, len(cls.NUMERALS) + 2)):
                also.append(cls.NUMERALS[int(w) - 2])
        return f" {' '.join(words)} ", f" {' '.join(also)} " if also else "", cls._number(words)

    def image(self, file):
        request = urllib.request.Request(self.IMAGES + file, headers={"User-Agent": "CrateApp/1.0"})
        try:
            with urllib.request.build_opener(_NoRedirect).open(request, timeout=30) as res:
                image = res.read(MAX_ARTWORK + 1)
        except urllib.error.HTTPError as e:
            e.close()
            raise LookupFailed(404 if e.code == 404 else 502, "LaunchBox doesn't have that picture." if e.code == 404 else "LaunchBox had a problem.")
        except OSError:
            raise LookupFailed(502, "Couldn't reach LaunchBox.")
        if len(image) > MAX_ARTWORK or not image_type(image):
            raise LookupFailed(502, "LaunchBox sent something that isn't a usable image.")
        return image


class _Transaction:
    def __init__(self, library):
        self.library = library

    def __enter__(self):
        self.library.lock.acquire()
        try:
            self.library.db.execute("BEGIN IMMEDIATE")
        except BaseException:
            self.library.lock.release()
            raise

    def __exit__(self, kind, *_):
        try:
            self.library.db.execute("ROLLBACK" if kind else "COMMIT")
        finally:
            self.library.lock.release()


def image_type(data):
    if data[:3] == b"\xff\xd8\xff":
        return "image/jpeg"
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return "image/png"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    return None


class Handler(SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    server_version = "Crate"
    sys_version = ""
    timeout = 60  # drop idle or stalled connections
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript", ".webmanifest": "application/manifest+json"}

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=self.web, **kwargs)

    def do_GET(self):
        self.api("GET") if self.is_api() else super().do_GET()

    def do_HEAD(self):
        self.reply(405) if self.is_api() else super().do_HEAD()

    def do_POST(self):
        self.api("POST")

    def do_PUT(self):
        self.api("PUT")

    def do_DELETE(self):
        self.api("DELETE")

    def is_api(self):
        return urlsplit(self.path).path.startswith("/api/")

    def list_directory(self, path):
        self.send_error(404)

    def end_headers(self):
        self.send_header("X-Content-Type-Options", "nosniff")
        if not self.is_api():
            self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def log_request(self, code="-", size="-"):
        if str(getattr(code, "value", code)) >= "400":
            super().log_request(code, size)

    def reply(self, status, body=b"", kind="application/json"):
        if not isinstance(body, bytes):
            body = json.dumps(body, ensure_ascii=False).encode()
        if status >= 400:
            self.close_connection = True  # the request body may be unread
        self.send_response(status)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        if self.close_connection:
            self.send_header("Connection", "close")
        self.end_headers()
        self.wfile.write(body)

    def signed_in(self):
        given = self.headers.get("Authorization", "").encode("latin-1", "replace")
        if hmac.compare_digest(given, self.credentials):
            return True
        time.sleep(1)  # slows down guessing
        return False

    def body(self, limit):
        try:
            length = int(self.headers.get("Content-Length", ""))
        except ValueError:
            raise BadRequest("Content-Length is required")
        if not 0 <= length <= limit:
            raise BadRequest("too large")
        data = self.rfile.read(length)
        if len(data) < length:
            raise BadRequest("incomplete request")
        return data

    def api(self, method):
        url = urlsplit(self.path)
        try:
            if (method, url.path) == ("GET", "/api/info"):
                return self.reply(200, {"app": "crate-server", "version": 1})
            if not self.signed_in():
                return self.reply(401, {"error": "wrong password"})
            if url.path == "/api/changes":
                if method == "GET":
                    since = parse_qs(url.query).get("since", ["0"])[0]
                    if not re.fullmatch(r"[0-9]{1,15}", since):
                        raise BadRequest("since must be a number")
                    return self.reply(200, self.library.changes(int(since)))
                if method == "POST":
                    try:
                        payload = json.loads(self.body(MAX_JSON))
                    except (ValueError, RecursionError):
                        raise BadRequest("not JSON")
                    return self.reply(200, self.library.apply(payload.get("items") if isinstance(payload, dict) else None))
            elif url.path.startswith("/api/artwork/"):
                id_ = item_id(url.path.removeprefix("/api/artwork/"))
                if method == "GET":
                    image = self.library.get_artwork(id_)
                    return self.reply(200, image, image_type(image)) if image else self.reply(404, {"error": "no artwork"})
                if method in ("PUT", "DELETE"):
                    image = self.body(MAX_ARTWORK) if method == "PUT" else None
                    if method == "PUT" and not image_type(image):
                        return self.reply(415, {"error": "artwork must be a JPEG, PNG or WebP image"})
                    version = self.library.set_artwork(id_, image)
                    return self.reply(404, {"error": "no such item"}) if version is False else self.reply(200, {"artwork": version})
            elif url.path.startswith("/api/picture/") and method in ("GET", "PUT"):
                id_ = item_id(url.path.removeprefix("/api/picture/"))
                if method == "GET":
                    image = self.library.get_picture(id_)
                    return self.reply(200, image, image_type(image)) if image else self.reply(404, {"error": "no such picture"})
                image = self.body(MAX_ARTWORK)
                if not image_type(image):
                    return self.reply(415, {"error": "a picture must be a JPEG, PNG or WebP image"})
                self.library.add_picture(id_, image)
                return self.reply(200, {})
            elif url.path == "/api/apple-music" and method == "GET":
                query = parse_qs(url.query)
                if album := query.get("album", [""])[0]:
                    if not re.fullmatch(r"[0-9]{1,15}", album):
                        raise BadRequest("album must be a number")
                    return self.reply(200, apple_music("lookup", {"id": album, "entity": "song", "limit": "200"}))
                term = query.get("term", [""])[0].strip()
                if not 0 < len(term) <= 300:
                    raise BadRequest("term is missing or too long")
                return self.reply(200, apple_music("search", {"term": term, "media": "music", "entity": "album", "limit": "25"}))
            elif url.path == "/api/discogs":
                if method == "PUT":
                    try:
                        payload = json.loads(self.body(10_000))
                    except (ValueError, RecursionError):
                        raise BadRequest("not JSON")
                    self.discogs.set_token(payload.get("token") if isinstance(payload, dict) else None)
                elif method == "DELETE":
                    self.discogs.forget()
                if method != "POST":
                    return self.reply(200, {"connected": bool(self.discogs.token())})
            elif method == "GET" and (m := re.fullmatch(r"/api/discogs/release/([1-9][0-9]{0,14})(?:/image/([0-9]{1,2}))?", url.path)):
                if m[2] is None:
                    return self.reply(200, self.discogs.release(int(m[1])))
                image = self.discogs.image(int(m[1]), int(m[2]))
                if not image_type(image):
                    raise LookupFailed(502, "Discogs sent something that isn't an image.")
                return self.reply(200, image, image_type(image))
            elif method == "GET" and (m := re.fullmatch(r"/api/discogs/release/([1-9][0-9]{0,14})/pressings", url.path)):
                return self.reply(200, self.discogs.pressings(int(m[1])))
            elif method == "GET" and (m := re.fullmatch(r"/api/discogs/release/([1-9][0-9]{0,14})/prices", url.path)):
                return self.reply(200, self.discogs.prices(int(m[1])))
            elif method == "GET" and url.path == "/api/discogs/collection":
                return self.reply(200, self.discogs.collection())
            elif method == "GET" and (m := re.fullmatch(r"/api/(discogs/barcode|products)/([0-9]{8}|[0-9]{12,13})", url.path)):
                return self.reply(200, self.products.find(m[2]) if m[1] == "products" else self.discogs.barcode(m[2]))
            elif url.path == "/api/steam":
                if method == "PUT":
                    try:
                        payload = json.loads(self.body(10_000))
                    except (ValueError, RecursionError):
                        raise BadRequest("not JSON")
                    if not isinstance(payload, dict):
                        raise BadRequest("not JSON")
                    self.steam.connect(payload.get("key"), payload.get("profile"))
                elif method == "DELETE":
                    self.steam.forget()
                if method != "POST":
                    return self.reply(200, {"connected": bool(self.steam.account())})
            elif url.path == "/api/steam/games" and method == "GET":
                return self.reply(200, self.steam.games())
            elif url.path == "/api/steam/apps" and method == "GET":
                ids = parse_qs(url.query).get("ids", [""])[0]
                if not re.fullmatch(r"[1-9][0-9]{0,9}(,[1-9][0-9]{0,9}){0,99}", ids):
                    raise BadRequest("ids must be up to 100 numbers")
                return self.reply(200, self.steam.describe(list(dict.fromkeys(map(int, ids.split(","))))))
            elif method == "GET" and (m := re.fullmatch(r"/api/steam/cover/([1-9][0-9]{0,9})", url.path)):
                image = self.steam.cover(int(m[1]))
                return self.reply(200, image, image_type(image))
            elif url.path == "/api/box-backs" and method == "GET":
                query = parse_qs(url.query)
                title, console = (query.get(k, [""])[0].strip() for k in ("title", "console"))
                if not (0 < len(title) <= 300 and 0 < len(console) <= 100):
                    raise BadRequest("title or console is missing or too long")
                return self.reply(200, self.launchbox.backs(title, console))
            elif url.path == "/api/games" and method == "GET":
                query = parse_qs(url.query)
                text, console = (query.get(k, [""])[0].strip() for k in ("q", "console"))
                if not (0 < len(text) <= 300 and len(console) <= 100):
                    raise BadRequest("q is missing or too long")
                return self.reply(200, self.launchbox.search(text, console))
            elif method == "GET" and url.path.startswith("/api/box-backs/image/"):
                file = url.path.removeprefix("/api/box-backs/image/")
                if not LaunchBox.FILE.fullmatch(file):
                    raise BadRequest("not a picture's name")
                image = self.launchbox.image(file)
                return self.reply(200, image, image_type(image))
            elif url.path in ("/api/shop", "/api/shop/photo") and method == "GET":
                link = parse_qs(url.query).get("url", [""])[0].strip()
                if not 0 < len(link) <= 2000 or re.search(r"[\x00-\x20\x7f]", link):
                    raise BadRequest("url is missing or not a link")
                if url.path == "/api/shop":
                    return self.reply(200, self.shop.page(link))
                image = self.shop.photo(link)
                if not image_type(image):
                    raise LookupFailed(502, "That site sent something that isn't a photo.")
                return self.reply(200, image, image_type(image))
            return self.reply(404, {"error": "not found"})
        except BadRequest as e:
            return self.reply(400, {"error": str(e)})
        except LookupFailed as e:
            return self.reply(e.status, {"error": str(e)})


def make_server(library, password, web, port, host=""):
    # Requests run in threads, and Alpine gives those so little stack that deeply nested JSON would crash Python
    # before it notices. With this much it raises RecursionError, which is answered like any other bad request.
    threading.stack_size(16 * 1024 * 1024)
    credentials = b"Basic " + base64.b64encode(f"crate:{password}".encode())
    handler = type("CrateHandler", (Handler,), {"library": library, "discogs": Discogs(library.folder), "products": Products(), "steam": Steam(library.folder), "launchbox": LaunchBox(library.folder), "shop": Shop(), "credentials": credentials, "web": str(web)})
    return ThreadingHTTPServer((host, port), handler)


def main():
    here = Path(__file__).resolve().parent
    password = os.environ.get("CRATE_PASSWORD", "")
    if not password:
        sys.exit("Set CRATE_PASSWORD to the password your devices will use.")
    library = Library(os.environ.get("CRATE_DATA", "data"))
    port = int(os.environ.get("CRATE_PORT", "8765"))

    def backups():
        while True:
            try:
                library.backup()
                library.forget_pictures()  # after the backup, which still has them
            except Exception as e:  # keep serving even if a backup fails (e.g. the disk is full)
                print(f"Backup failed: {e}", file=sys.stderr, flush=True)
            time.sleep(3600)

    threading.Thread(target=backups, daemon=True).start()
    print(f"Crate is running on port {port}", flush=True)
    make_server(library, password, os.environ.get("CRATE_WEB", here.parent / "web"), port).serve_forever()


if __name__ == "__main__":
    main()
