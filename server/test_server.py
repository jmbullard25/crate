"""Run with: python3 -m unittest discover server"""
import base64
import http.client
import ipaddress
import io
import json
import os
import socket
import tempfile
import threading
import time
import unittest
import zipfile
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlencode, urlsplit

import crate_server
from crate_server import KEEP_BACKUPS, Library, make_server

A = "AAAAAAAA-0000-4000-8000-000000000001"
B = "AAAAAAAA-0000-4000-8000-000000000002"
JPEG = b"\xff\xd8\xff" + b"x" * 100
WEB = Path(__file__).resolve().parent.parent / "web"


class Base(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.library = Library(tmp.name)
        self.addCleanup(self.library.db.close)
        self.server = make_server(self.library, "pässword", WEB, 0, "127.0.0.1")
        threading.Thread(target=self.server.serve_forever, daemon=True).start()
        self.addCleanup(self.server.server_close)
        self.addCleanup(self.server.shutdown)

    def call(self, method, path, body=None, password="pässword"):
        c = http.client.HTTPConnection("127.0.0.1", self.server.server_port, timeout=10)
        headers = {"Authorization": "Basic " + base64.b64encode(f"crate:{password}".encode()).decode()} if password else {}
        c.request(method, path, json.dumps(body) if isinstance(body, dict) else body, headers)
        r = c.getresponse()
        data = r.read()
        c.close()
        return r.status, json.loads(data) if r.getheader("Content-Type") == "application/json" else data

    def push(self, *items):
        status, body = self.call("POST", "/api/changes", {"items": list(items)})
        self.assertEqual(status, 200, body)
        return body["items"]

    def pull(self, since=0):
        return self.call("GET", f"/api/changes?since={since}")[1]


class ServerTest(Base):
    def test_password(self):
        self.assertEqual(self.call("GET", "/api/info", password=None)[0], 200)
        for method, path in [("GET", "/api/changes"), ("POST", "/api/changes"), ("GET", f"/api/artwork/{A}"), ("PUT", f"/api/artwork/{A}")]:
            self.assertEqual(self.call(method, path, password=None)[0], 401)
        self.assertEqual(self.call("GET", "/api/changes", password="wrong")[0], 401)

    def test_pictures(self):
        self.assertEqual(self.call("GET", f"/api/picture/{B}", password=None)[0], 401)
        self.assertEqual(self.call("GET", f"/api/picture/{B}")[0], 404)
        self.assertEqual(self.call("PUT", f"/api/picture/{B}", b"<svg>")[0], 415)
        self.assertEqual(self.call("PUT", "/api/picture/x", JPEG)[0], 400)
        self.push({"id": A, "set": {"title": "Rumours", "extras": json.dumps({"list": [{"id": B}]})}})
        self.assertEqual(self.call("PUT", f"/api/picture/{B}", JPEG)[0], 200)
        self.assertEqual(self.call("PUT", f"/api/picture/{B}", JPEG + b"y")[0], 200)  # they never change
        self.assertEqual(self.call("GET", f"/api/picture/{B}"), (200, JPEG))
        # Kept as long as an item has it, and for a while after that.
        self.library.db.execute("UPDATE pictures SET used = 0")
        self.library.forget_pictures()
        self.push({"id": A, "deleted": True})
        self.library.forget_pictures()
        self.assertEqual(self.call("GET", f"/api/picture/{B}")[0], 200)
        self.library.forget_pictures(days=-1)
        self.assertEqual(self.call("GET", f"/api/picture/{B}")[0], 404)

    def test_edits_to_different_fields_both_survive(self):
        self.push({"id": A, "set": {"title": "Rumours", "dateAdded": "2026-01-02T03:04:05.678Z"}})
        rev = self.pull()["rev"]
        self.push({"id": A, "set": {"rating": 5}})
        self.push({"id": A, "set": {"location": "Den"}})
        changes = self.pull(rev)
        self.assertEqual(len(changes["items"]), 1)
        data = changes["items"][0]["data"]
        self.assertEqual((data["title"], data["rating"], data["location"]), ("Rumours", 5, "Den"))
        self.assertEqual(data["dateAdded"], "2026-01-02T03:04:05.000Z")
        self.assertEqual(self.pull(changes["rev"])["items"], [])

    def test_originality_is_kept(self):
        self.push({"id": A, "set": {"title": "Game Boy Color", "originality": "modified", "mods": "LCD screen"}})
        data = self.pull()["items"][0]["data"]
        self.assertEqual((data["originality"], data["mods"]), ("modified", "LCD screen"))

    def test_copies_are_kept(self):
        copies = json.dumps([{"id": "2", "condition": "good", "notes": "from the fair"}])
        self.push({"id": A, "set": {"title": "One", "copies": copies}}, {"id": B, "set": {"title": "Two"}})
        self.assertEqual([i["data"]["copies"] for i in self.pull()["items"]], [copies, ""])

    def test_prices_are_whole_cents(self):
        data = self.push({"id": A, "set": {"pricePaid": 1250, "value": 0, "valued": "Discogs 2026-12-30"}})[0]["data"]
        self.assertEqual((data["pricePaid"], data["value"], data["valued"]), (1250, 0, "Discogs 2026-12-30"))
        for bad in (12.5, -1, "12", True):
            self.assertEqual(self.call("POST", "/api/changes", {"items": [{"id": A, "set": {"value": bad}}]})[0], 400, bad)

    def test_repeating_a_change_is_harmless(self):
        self.push({"id": A, "set": {"title": "One"}})
        rev = self.pull()["rev"]
        self.push({"id": A, "set": {"title": "One"}})
        self.assertEqual(self.pull()["rev"], rev)

    def test_delete_and_bring_back(self):
        self.push({"id": A, "set": {"title": "One"}})
        self.call("PUT", f"/api/artwork/{A}", JPEG)
        self.push({"id": A, "deleted": True}, {"id": B, "deleted": True})
        self.assertEqual([(i["id"], i["deleted"]) for i in self.pull()["items"]], [(A, True)])
        self.assertEqual(self.call("GET", f"/api/artwork/{A}")[0], 404)
        self.assertEqual(self.call("PUT", f"/api/artwork/{A}", JPEG)[0], 404)
        item = self.push({"id": A, "set": {"rating": 2}})[0]
        self.assertEqual((item["data"]["title"], item["data"]["rating"], item["artwork"]), ("One", 2, None))

    def test_bad_input_changes_nothing(self):
        for bad in [{"id": "../x", "set": {}}, {"id": B, "set": {"year": "1977"}}, {"id": B, "set": {"rating": True}},
                    {"id": B, "set": {"dateAdded": "soon"}}, {"id": B}, "x"]:
            status, _ = self.call("POST", "/api/changes", {"items": [{"id": A, "set": {"title": "One"}}, bad]})
            self.assertEqual(status, 400, bad)
        for body in [b"{", b"[]", b"null", b"[" * 200000]:
            self.assertEqual(self.call("POST", "/api/changes", body)[0], 400)
        self.assertEqual(self.call("GET", "/api/changes?since=x")[0], 400)
        self.assertEqual(self.pull()["items"], [])

    def test_half_a_character_is_replaced(self):
        item = self.push({"id": A, "set": {"title": "a\ud83d"}})[0]
        self.assertEqual(item["data"]["title"], "a?")

    def test_threads_have_room_for_nested_json(self):
        self.assertGreaterEqual(threading.stack_size(), 16 * 1024 * 1024)

    def test_artwork(self):
        self.push({"id": A, "set": {}})
        self.assertEqual(self.call("PUT", f"/api/artwork/{A}", b"<html>")[0], 415)
        version = self.call("PUT", f"/api/artwork/{A}", JPEG)[1]["artwork"]
        self.assertEqual(self.pull()["items"][0]["artwork"], version)
        self.assertEqual(self.call("GET", f"/api/artwork/{A}"), (200, JPEG))
        self.call("DELETE", f"/api/artwork/{A}")
        self.assertIsNone(self.pull()["items"][0]["artwork"])

    def test_large_libraries_come_in_pages(self):
        ids = [f"AAAAAAAA-0000-4000-8000-{n:012X}" for n in range(crate_server.PAGE + 5)]
        self.push(*({"id": i, "set": {"title": i}} for i in ids))
        first = self.pull()
        self.assertTrue(first["more"])
        second = self.pull(first["items"][-1]["rev"])
        self.assertFalse(second["more"])
        self.assertEqual([i["id"] for i in first["items"] + second["items"]], ids)

    def test_serves_only_the_web_app(self):
        self.assertIn(b"<title>Crate</title>", self.call("GET", "/", password=None)[1])
        for path in ["/../server/crate_server.py", "/%2e%2e/server/crate_server.py", "/js/", "/nope"]:
            self.assertEqual(self.call("GET", path, password=None)[0], 404, path)

    def test_backup(self):
        folder = self.library.folder / "backups"
        self.library.backup()
        self.assertEqual(list(folder.iterdir()), [])  # nothing to back up yet
        self.push({"id": A, "set": {"title": "One"}})
        for n in range(KEEP_BACKUPS + 3):
            (folder / f"crate-2020-01-{n + 1:02}.db").touch()
        self.library.backup()
        kept = sorted(folder.iterdir())
        self.assertEqual(len(kept), KEEP_BACKUPS)
        copy = crate_server.sqlite3.connect(kept[-1])
        self.addCleanup(copy.close)
        self.assertEqual(copy.execute("SELECT count(*) FROM items").fetchone(), (1,))



TOKEN = "t" * 40
TRACKLIST = [
    {"position": "", "type_": "heading", "title": "First Side", "duration": ""},
    {"position": "A1", "type_": "track", "title": "One", "duration": "3:45",
     "artists": [{"name": "Prince (2)", "anv": "", "join": "&"}, {"name": "The Band", "anv": "Band*", "join": ""}]},
    {"position": "", "type_": "index", "title": "Medley", "duration": "5:00",
     "sub_tracks": [{"position": "A2.a", "type_": "track", "title": "Two", "duration": ""}]},
]


class FakeDiscogs(BaseHTTPRequestHandler):
    seen = []
    maximum = "$3,335.41"

    def do_GET(self):
        self.seen.append((self.path, self.headers.get("Authorization")))
        here = f"http://127.0.0.1:{self.server.server_port}"
        status, body, headers = 404, b"{}", {}
        if self.path.startswith("/search?term=caf%C3%A9+%26+co&"):
            status, body = 200, b'{"results": [{"collectionName": "One"}]}'
        elif self.path.startswith("/lookup?id=12&entity=song"):
            status, body = 200, b'{"results": [{"trackName": "Song"}]}'
        elif self.path.startswith("/search?term=phone"):
            status, headers = 302, {"Location": "musics://x"}
        elif self.path.startswith("/img/"):
            status, body = 200, JPEG
        elif self.path.startswith("/shop?upc="):
            code = self.path.removeprefix("/shop?upc=")
            if code == "883929247318":
                status, body = 200, json.dumps({"code": "OK", "items": [{"title": "Film (DVD)", "category": "Media", "offers": []}, {"title": ""}]}).encode()
            elif code == "12345670":
                status, body = 429, b'{"code": "EXCEED_LIMIT"}'
        elif self.headers.get("Authorization") != f"Discogs token={TOKEN}":
            status = 401
        elif self.path == "/oauth/identity":
            status, body = 200, b'{"username": "a b"}'
        elif self.path == "/users/a%20b":
            status, body = 200, b'{"num_collection": 69}'
        elif self.path == "/users/a%20b/collection/value":
            status, body = 200, json.dumps({"minimum": "$1,134.72", "median": "$1,884.88", "maximum": self.maximum}).encode()
        elif self.path == "/releases/7":
            images = [{"type": "secondary", "uri": here + "/img/back", "uri150": here + "/img/back150"},
                      {"type": "primary", "uri": here + "/img/front", "uri150": here + "/img/front150"},
                      {"type": "secondary", "uri": "http://evil.example/x"}]
            status, body = 200, json.dumps({"images": images, "tracklist": TRACKLIST, "formats": [{"name": "Vinyl", "qty": "1", "text": "Blue Translucent", "descriptions": ["LP", "Album"]}, {"name": "CD"}]}).encode()
        elif self.path.startswith("/database/search?type=release&barcode="):
            found = [{"id": 7, "title": "A - B", "year": "1982", "format": ["CD"], "label": ["L", "M"], "catno": "C1"}, {"title": "no id"}]
            status, body = 200, json.dumps({"results": found if "=0042100005264&" in self.path else []}).encode()
        elif self.path == "/marketplace/price_suggestions/7":
            status, body = 200, json.dumps({"Mint (M)": {"currency": "USD", "value": 24.995}, "Good (G)": {"currency": "USD", "value": 3}, "Poor (P)": None}).encode()
        elif self.path == "/marketplace/price_suggestions/6":
            status = 200
        elif self.path == "/releases/20":
            status, body = 200, b'{"master_id": 5, "country": "US"}'
        elif self.path == "/masters/5/versions?format=Vinyl&per_page=100":
            version = lambda id_, text="LP", country="UK", released="2001", thumb="x": {"id": id_, "format": text, "country": country, "released": released, "thumb": thumb}
            status, body = 200, json.dumps({"versions": [version(20), version(21), version(22, released="2010"), version(23, country="US"), version(24, "LP, Album, Gat"),
                                                         version(25, "LP, Gatefold", "US"), version(26, thumb=""), {"id": "x"}, None, *[version(n, released="1990") for n in range(30, 40)]]}).encode()
        elif self.path == "/releases/8":
            status, headers = 302, {"Location": here + "/img/stolen"}
        elif self.path == "/releases/9":
            status = 429
        self.send_response(status)
        for h in {**headers, "Content-Length": str(len(body))}.items():
            self.send_header(*h)
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *_):
        pass


class DiscogsTest(Base):
    def setUp(self):
        super().setUp()
        fake = ThreadingHTTPServer(("127.0.0.1", 0), FakeDiscogs)
        threading.Thread(target=fake.serve_forever, daemon=True).start()
        self.addCleanup(fake.server_close)
        self.addCleanup(fake.shutdown)
        FakeDiscogs.seen.clear()
        self.discogs = self.server.RequestHandlerClass.discogs
        self.discogs.API = f"http://127.0.0.1:{fake.server_port}"
        self.discogs.IMAGES = self.discogs.API + "/img/"
        self.discogs.GAP = 0

    def test_token(self):
        for method in ("GET", "PUT", "DELETE"):
            self.assertEqual(self.call(method, "/api/discogs", password=None)[0], 401)
        self.assertEqual(self.call("GET", "/api/discogs"), (200, {"connected": False}))
        self.assertEqual(self.call("GET", "/api/discogs/release/7")[0], 403)
        for bad in ("", "x\r\nHost: y", None):
            self.assertEqual(self.call("PUT", "/api/discogs", {"token": bad})[0], 400)
        self.assertEqual(self.call("PUT", "/api/discogs", {"token": "w" * 40})[0], 403)  # Discogs says no
        self.assertFalse(self.discogs.file.exists())
        self.assertEqual(self.call("PUT", "/api/discogs", {"token": TOKEN}), (200, {"connected": True}))
        self.assertEqual(self.discogs.file.stat().st_mode & 0o777, 0o600)
        self.assertEqual(self.call("DELETE", "/api/discogs"), (200, {"connected": False}))
        self.assertFalse(self.discogs.file.exists())

    def test_apple_music(self):
        self.addCleanup(setattr, crate_server, "APPLE_MUSIC", crate_server.APPLE_MUSIC)
        crate_server.APPLE_MUSIC = self.discogs.API
        self.assertEqual(self.call("GET", "/api/apple-music?term=x", password=None)[0], 401)
        self.assertEqual(self.call("GET", "/api/apple-music?term=caf%C3%A9%20%26%20co"), (200, {"results": [{"collectionName": "One"}]}))
        self.assertEqual(self.call("GET", "/api/apple-music?album=12"), (200, {"results": [{"trackName": "Song"}]}))
        self.assertEqual(self.call("GET", "/api/apple-music?album=x")[0], 400)
        self.assertEqual(self.call("GET", "/api/apple-music?term=phone")[0], 502)
        self.assertEqual(self.call("GET", "/api/apple-music?term=")[0], 400)

    def test_barcode(self):
        path = "/api/discogs/barcode/042100005264"
        self.assertEqual(self.call("GET", path, password=None)[0], 401)
        self.assertEqual(self.call("GET", path)[0], 403)
        self.call("PUT", "/api/discogs", {"token": TOKEN})
        self.assertEqual(self.call("GET", path), (200, {"results": [
            {"id": 7, "title": "A - B", "year": "1982", "country": "", "catno": "C1", "thumb": "", "format": ["CD"], "genre": [], "style": [], "label": "L"}]}))
        self.assertEqual(self.call("GET", "/api/discogs/barcode/5099902988023"), (200, {"results": []}))
        self.assertEqual(self.call("GET", "/api/discogs/barcode/12")[0], 404)

    def test_prices(self):
        self.assertEqual(self.call("GET", "/api/discogs/release/7/prices", password=None)[0], 401)
        self.assertEqual(self.call("GET", "/api/discogs/release/7/prices")[0], 403)
        self.call("PUT", "/api/discogs", {"token": TOKEN})
        self.assertEqual(self.call("GET", "/api/discogs/release/7/prices"), (200, {"currency": "USD", "prices": {"mint": 2500, "good": 300}}))
        self.assertEqual(self.call("GET", "/api/discogs/release/6/prices"), (200, {"currency": "", "prices": {}}))
        self.assertEqual(self.call("GET", "/api/discogs/release/5/prices")[0], 404)

    def test_collection(self):
        path = "/api/discogs/collection"
        self.assertEqual(self.call("GET", path, password=None)[0], 401)
        self.assertEqual(self.call("GET", path)[0], 403)
        self.call("PUT", "/api/discogs", {"token": TOKEN})
        for _ in range(2):
            self.assertEqual(self.call("GET", path), (200, {"currency": "USD", "low": 113472, "median": 188488, "high": 333541, "records": 69}))
        self.assertEqual(len([p for p, _ in FakeDiscogs.seen if p.endswith("/value")]), 1)  # the second answer was kept
        self.addCleanup(setattr, FakeDiscogs, "maximum", FakeDiscogs.maximum)
        for maximum, status, currency in (("CA$5.00", 200, "CA$"), (None, 502, None)):
            FakeDiscogs.maximum = maximum
            self.call("PUT", "/api/discogs", {"token": TOKEN})  # looks again
            got, body = self.call("GET", path)
            self.assertEqual((got, body.get("currency")), (status, currency))

    def test_products(self):
        self.server.RequestHandlerClass.products.URL = self.discogs.API + "/shop"
        self.assertEqual(self.call("GET", "/api/products/883929247318", password=None)[0], 401)
        for _ in range(2):
            self.assertEqual(self.call("GET", "/api/products/883929247318"), (200, {"products": [{"title": "Film (DVD)", "category": "Media"}]}))
        self.assertEqual(len(FakeDiscogs.seen), 1)  # the second answer was kept
        self.assertIsNone(FakeDiscogs.seen[0][1])
        self.assertEqual(self.call("GET", "/api/products/042100005264"), (200, {"products": []}))
        status, body = self.call("GET", "/api/products/12345670")
        self.assertEqual(status, 503)
        self.assertIn("used up", body["error"])

    def test_pressings(self):
        self.call("PUT", "/api/discogs", {"token": TOKEN})
        self.assertEqual(self.call("GET", "/api/discogs/release/20/pressings", password=None)[0], 401)
        self.assertEqual(self.call("GET", "/api/discogs/release/20/pressings"), (200, {"pressings": [25, 24, 23, 22, 21, 30, 31, 32]}))
        self.assertEqual(self.call("GET", "/api/discogs/release/7/pressings"), (200, {"pressings": []}))  # the only one
        self.assertEqual(self.call("GET", "/api/discogs/release/404/pressings")[0], 404)

    def test_covers(self):
        self.call("PUT", "/api/discogs", {"token": TOKEN})
        status, release = self.call("GET", "/api/discogs/release/7")
        self.assertEqual([i["type"] for i in release["images"]], ["primary", "secondary"])
        self.assertEqual(len({i["key"] for i in release["images"]}), 2)
        self.assertFalse(release["gatefold"])
        address = "https://i.discogs.com/{}/rs:fit/g:sm/q:{}/h:{}/w:{}/czM6Ly9k/LWRh.jpeg"
        self.assertEqual(self.discogs.image_key(address.format("a", 90, 600, 600)), self.discogs.image_key(address.format("b", 40, 150, 150)))
        self.assertEqual([(t["position"], t["title"], t["duration"], t["artist"]) for t in release["tracks"]],
                         [("", "First Side", "", ""), ("A1", "One", "3:45", "Prince & Band"), ("", "Medley", "5:00", ""), ("A2.a", "Two", "", "")])
        self.assertEqual(release["formats"], [{"name": "Vinyl", "text": "Blue Translucent", "qty": "1", "descriptions": ["LP", "Album"]}, {"name": "CD", "text": "", "qty": "", "descriptions": []}])
        self.assertEqual(self.call("GET", "/api/discogs/release/7/image/0"), (200, JPEG))
        self.assertIn(("/img/front", None), FakeDiscogs.seen)  # images are fetched without the token
        self.assertEqual(self.call("GET", "/api/discogs/release/7/image/2")[0], 404)
        self.assertEqual(self.call("GET", "/api/discogs/release/404")[0], 404)
        self.assertEqual(self.call("GET", "/api/discogs/release/9")[0], 503)
        self.assertEqual(self.call("GET", "/api/discogs/release/8")[0], 502)
        self.assertNotIn("/img/stolen", [p for p, _ in FakeDiscogs.seen])  # redirects aren't followed


KEY = "0123456789ABCDEF" * 2
ME = "76561190000000001"


class FakeSteam(BaseHTTPRequestHandler):
    seen, private = [], False

    def do_GET(self):
        url = urlsplit(self.path)
        query = {k: v[0] for k, v in parse_qs(url.query).items()}
        self.seen.append((url.path, query))
        status, body = 200, None
        if url.path.startswith("/IStoreBrowseService/GetItems/v1"):
            ids = [i["appid"] for i in json.loads(query["input_json"])["ids"]]
            known = {
                10: {"name": "Game", "type": 0, "release": {"steam_release_date": 1420070400}, "assets": {"asset_url_format": "steam/apps/10/${FILENAME}?t=1", "library_capsule": "abc/lib.jpg"}},
                11: {"name": "Add-on", "type": 4, "related_items": {"parent_appid": 10}},
                12: {"name": "Soundtrack", "type": 11},
            }
            body = {"store_items": [{"appid": i, "success": 1, **known[i]} if i in known else {"appid": i, "success": 15} for i in ids]}
        elif url.path.startswith("/img/"):
            status = 200 if url.path in ("/img/steam/apps/10/abc/lib.jpg", "/img/steam/apps/99/library_600x900.jpg") else 404
        elif query.get("key") != KEY:
            status = 401
        elif url.path.startswith("/ISteamUser/ResolveVanityURL/v1"):
            body = {"success": 1, "steamid": ME} if query["vanityurl"] == "david" else {"success": 42}
        elif url.path.startswith("/ISteamUser/GetPlayerSummaries/v2"):
            body = {"players": [{"steamid": ME}] if query["steamids"] == ME else []}
        elif url.path.startswith("/IPlayerService/GetOwnedGames/v1"):
            body = {} if self.private else {"game_count": 1, "games": [{"appid": 10, "name": "Game", "playtime_forever": 90}]}
        data = JPEG if url.path.startswith("/img/") else json.dumps({"response": body}).encode()
        self.send_response(status)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def log_message(self, *_):
        pass


class SteamTest(Base):
    def setUp(self):
        super().setUp()
        fake = ThreadingHTTPServer(("127.0.0.1", 0), FakeSteam)
        threading.Thread(target=fake.serve_forever, daemon=True).start()
        self.addCleanup(fake.server_close)
        self.addCleanup(fake.shutdown)
        self.addCleanup(setattr, FakeSteam, "private", False)
        FakeSteam.seen.clear()
        self.steam = self.server.RequestHandlerClass.steam
        self.steam.API = f"http://127.0.0.1:{fake.server_port}"
        self.steam.IMAGES = self.steam.API + "/img/"

    def test_connecting(self):
        for method, path in [("GET", ""), ("PUT", ""), ("DELETE", ""), ("GET", "/games"), ("GET", "/apps?ids=1"), ("GET", "/cover/1")]:
            self.assertEqual(self.call(method, "/api/steam" + path, password=None)[0], 401)
        self.assertEqual(self.call("GET", "/api/steam"), (200, {"connected": False}))
        self.assertEqual(self.call("GET", "/api/steam/games")[0], 403)
        for key, profile, status in [("x", "david", 400), (KEY, "", 400), (KEY, "a b", 400), (None, None, 400),
                                     ("F" * 32, "david", 403), (KEY, "nobody", 404), (KEY, ME[:-1] + "2", 404)]:
            self.assertEqual(self.call("PUT", "/api/steam", {"key": key, "profile": profile})[0], status, (key, profile))
        self.assertFalse(self.steam.file.exists())
        for profile in ("david", ME, "https://steamcommunity.com/id/david/", f"steamcommunity.com/profiles/{ME}/games?tab=all"):
            status, body = self.call("PUT", "/api/steam", {"key": f" {KEY} ", "profile": profile})
            self.assertEqual((status, body), (200, {"connected": True}))
            self.assertEqual(self.steam.account(), {"key": KEY, "steamid": ME})
        self.assertEqual(self.steam.file.stat().st_mode & 0o777, 0o600)
        self.assertEqual(self.call("DELETE", "/api/steam"), (200, {"connected": False}))
        self.assertFalse(self.steam.file.exists())

    def test_games(self):
        self.call("PUT", "/api/steam", {"key": KEY, "profile": "david"})
        self.assertEqual(self.call("GET", "/api/steam/games"), (200, {"games": [{"id": 10, "name": "Game", "minutes": 90}]}))
        FakeSteam.private = True
        status, body = self.call("GET", "/api/steam/games")
        self.assertEqual(status, 409)
        self.assertIn("Public", body["error"])

    def test_apps_and_covers(self):
        FakeSteam.seen.clear()
        for _ in range(2):
            self.assertEqual(self.call("GET", "/api/steam/apps?ids=10,11,12")[1], {"apps": [
                {"id": 10, "name": "Game", "type": "game", "parent": None, "year": 2015},
                {"id": 11, "name": "Add-on", "type": "dlc", "parent": 10, "year": None},
                {"id": 12, "name": "Soundtrack", "type": "other", "parent": None, "year": None}]})
        self.assertEqual(len(FakeSteam.seen), 1)  # the second answer was kept
        self.assertNotIn("key", FakeSteam.seen[0][1])
        self.assertEqual(self.call("GET", "/api/steam/apps?ids=99"), (200, {"apps": []}))
        for bad in ("", "0", "1,,2", "x", ",".join(["1"] * 101)):
            self.assertEqual(self.call("GET", f"/api/steam/apps?ids={bad}")[0], 400)
        self.assertEqual(self.call("GET", "/api/steam/cover/10"), (200, JPEG))
        self.assertEqual(self.call("GET", "/api/steam/cover/99"), (200, JPEG))  # not described, but still in the old place
        self.assertEqual(self.call("GET", "/api/steam/cover/98")[0], 404)

    def test_fields(self):
        item, = self.push({"id": A, "set": {"title": "Game", "steamID": 10, "playMinutes": 90, "dlc": "One\nTwo"}})
        self.assertEqual([item["data"][k] for k in ("steamID", "playMinutes", "dlc")], [10, 90, "One\nTwo"])
        for bad in ({"playMinutes": -1}, {"playMinutes": None}, {"steamID": "10"}, {"dlc": []}):
            self.assertEqual(self.call("POST", "/api/changes", {"items": [{"id": A, "set": bad}]})[0], 400)


SCAN = "0123abcd-0000-4000-8000-00000000000{}.jpg"


class FakeLaunchBox(BaseHTTPRequestHandler):
    seen, list = [], b""

    def do_GET(self):
        self.seen.append(self.path)
        body = {"/Metadata.zip": self.list, "/img/" + SCAN.format(1): JPEG, "/img/" + SCAN.format(2): b"<html>"}.get(self.path, b"")
        self.send_response(200 if body else 404)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *_):
        pass


def launchbox_list():
    game = lambda n, name, console="Nintendo Entertainment System", more="": f"<Game><Name>{name}</Name><DatabaseID>{n}</DatabaseID><Platform>{console}</Platform>{more}</Game>"
    also = lambda n, name: f"<GameAlternateName><AlternateName>{name}</AlternateName><DatabaseID>{n}</DatabaseID></GameAlternateName>"
    image = lambda n, scan, region="North America", kind="Box - Back", file=None: (f"<GameImage><DatabaseID>{n}</DatabaseID><FileName>{file or SCAN.format(scan)}</FileName>"
                                                                                  f"<Type>{kind}</Type><Region>{region}</Region></GameImage>")
    xml = "<LaunchBox>" + "".join([
        game(1, "Pok\u00e9mon &amp; Friends"), game(2, "Airwolf (Acclaim)"), game(3, "Tetris"), game(4, "Tetris", "Nintendo Game Boy"), game(5, "Blocks"), game(6, "No Back"),
        game(7, "Mega Man VII", "Super Nintendo Entertainment System", "<ReleaseDate>1995-03-24T00:00:00</ReleaseDate><Publisher>Capcom</Publisher><CommunityRatingCount>9</CommunityRatingCount>"),
        game(8, "Mega Man 2", more="<ReleaseYear>1988</ReleaseYear><Developer>Capcom</Developer><CommunityRatingCount>50</CommunityRatingCount>"),
        game(9, "Mega Man 2 Hack", more="<ReleaseType>ROM Hack</ReleaseType>"), game(10, "Mega Man 2 Again", more="<ReleaseType>Homebrew</ReleaseType><CommunityRatingCount>99</CommunityRatingCount>"),
        image(7, 1, "Japan", "Box - Front"), image(7, 2, "Europe", "Box - Front"), image(7, 3, "North America", "Fanart - Box - Front"),
        image(8, 0, "North America", "Box - Front", "r2_" + SCAN.format(8)),
        also(5, "Tetris"), also(5, "Bricks"),
        image(1, 1, kind="Box - Back - Reconstructed"), image(1, 2, "Japan"), image(1, 3, kind="Box - Front"), image(1, 0, file="../../secret.jpg"),
        image(2, 4), image(3, 5), image(4, 6), image(5, 7)]) + "</LaunchBox>"
    out = io.BytesIO()
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("Metadata.xml", xml)
    return out.getvalue()


class BoxBacksTest(Base):
    def setUp(self):
        super().setUp()
        fake = ThreadingHTTPServer(("127.0.0.1", 0), FakeLaunchBox)
        threading.Thread(target=fake.serve_forever, daemon=True).start()
        self.addCleanup(fake.server_close)
        self.addCleanup(fake.shutdown)
        FakeLaunchBox.seen.clear()
        FakeLaunchBox.list = launchbox_list()
        self.boxes = self.server.RequestHandlerClass.launchbox
        self.boxes.LIST = f"http://127.0.0.1:{fake.server_port}/Metadata.zip"
        self.boxes.IMAGES = f"http://127.0.0.1:{fake.server_port}/img/"

    def find(self, title, console="Nintendo Entertainment System"):
        return self.call("GET", "/api/box-backs?" + urlencode({"title": title, "console": console}))

    def settle(self):
        for _ in range(500):
            if not self.boxes.working:
                return
            time.sleep(0.01)
        self.fail("still working")

    def files(self, *args):
        return [b["file"][-5] for b in self.find(*args)[1]["backs"]]

    def test_finding(self):
        self.assertEqual(self.call("GET", "/api/box-backs?title=x&console=y", password=None)[0], 401)
        self.assertEqual(FakeLaunchBox.seen, [])  # nothing is fetched until a game asks
        (self.library.folder / "box-backs.db").touch()  # from an older version
        self.assertEqual(self.find("Tetris"), (200, {"ready": False, "backs": []}))
        self.settle()
        self.assertEqual(self.find("pokemon and friends!")[1], {"ready": True, "backs": [
            {"file": SCAN.format(2), "region": "Japan", "redrawn": False}, {"file": SCAN.format(1), "region": "North America", "redrawn": True}]})
        self.assertEqual(self.files("Airwolf"), ["4"])
        self.assertEqual(self.files("Tetris"), ["5"])  # not the one that's also known by that name
        self.assertEqual(self.files("The Tetris (1989)", "Nintendo Game Boy"), ["6"])
        self.assertEqual(self.files("Bricks"), ["7"])
        for nothing in ("No Back", "Tetri", "???"):
            self.assertEqual(self.find(nothing), (200, {"ready": True, "backs": []}))
        self.assertEqual(FakeLaunchBox.seen, ["/Metadata.zip"])
        self.assertEqual([p.name for p in self.library.folder.glob("*box*")], ["launchbox.db"])
        for bad in ("", "title=x", "console=x", "title=%20&console=x", "console=x&title=" + "x" * 301):
            self.assertEqual(self.call("GET", "/api/box-backs?" + bad)[0], 400)

    def test_search(self):
        search = lambda q, console="": self.call("GET", "/api/games?" + urlencode({"q": q, "console": console}))
        titles = lambda *args: [(g["title"], g["fit"]) for g in search(*args)[1]["games"]]
        self.assertEqual(self.call("GET", "/api/games?q=x", password=None)[0], 401)
        self.assertEqual(search("Tetris"), (200, {"ready": False, "games": []}))
        self.settle()
        self.assertEqual(search("mega man 7")[1]["games"][0], {
            "title": "Mega Man VII", "console": "Super Nintendo Entertainment System", "year": 1995, "maker": "Capcom", "front": SCAN.format(2), "fit": 0})
        two, again, *_ = search("megaman 2")[1]["games"]
        self.assertEqual((two["title"], two["year"], two["maker"], two["front"], two["fit"]), ("Mega Man 2", 1988, "Capcom", "r2_" + SCAN.format(8), 0))
        self.assertNotIn("Mega Man 2 Hack", [t for t, _ in titles("mega man 2")])
        self.assertEqual(titles("mega man")[:3], [("Mega Man 2", 1), ("Mega Man VII", 1), ("Mega Man 2 Again", 1)])  # the best known first, and what fans made last
        self.assertEqual(titles("megaman snes")[0], ("Mega Man VII", 2))
        self.assertEqual(titles("mega man", "Super Nintendo Entertainment System"), [("Mega Man VII", 1)])
        self.assertEqual(titles("tetris")[:3], [("Tetris", 0), ("Tetris", 0), ("Blocks", 1)])  # also known by that name
        self.assertEqual(titles("mega men 2")[0], ("Mega Man 2", 3))
        self.assertEqual(titles("tetrsi")[0], ("Tetris", 3))
        for nothing in (("x",), ("the",), ("???",), ("zzzzz qqqq",), ("tetris", "Nintendo 64")):
            self.assertEqual(titles(*nothing), [])
        for bad in ("", "q=", "q=%20", "q=" + "x" * 301, "q=x&console=" + "x" * 101):
            self.assertEqual(self.call("GET", "/api/games?" + bad)[0], 400)

    def test_no_list(self):
        FakeLaunchBox.list = b"not a zip"
        self.assertFalse(self.find("Tetris")[1]["ready"])
        self.settle()
        self.assertEqual(self.find("Tetris")[0], 502)
        self.assertEqual(len(FakeLaunchBox.seen), 1)  # it isn't asked again right away
        self.assertEqual(list(self.library.folder.glob("*box*")), [])

    def test_old_list(self):
        self.find("Tetris")
        self.settle()
        os.utime(self.boxes.file, (1, 1))
        FakeLaunchBox.list = b""
        self.assertEqual(self.files("Tetris"), ["5"])  # the old one does until there's a new one
        self.settle()
        self.assertEqual(self.files("Tetris"), ["5"])
        self.assertEqual(len(FakeLaunchBox.seen), 2)

    def test_images(self):
        self.assertEqual(self.call("GET", "/api/box-backs/image/" + SCAN.format(1)), (200, JPEG))
        self.assertEqual(self.call("GET", "/api/box-backs/image/" + SCAN.format(2))[0], 502)
        self.assertEqual(self.call("GET", "/api/box-backs/image/" + SCAN.format(3))[0], 404)
        for bad in ("x.jpg", "../Metadata.zip", SCAN.format(1) + "?a", "%2e%2e/" + SCAN.format(1)):
            self.assertIn(self.call("GET", "/api/box-backs/image/" + bad)[0], (200,) if "?" in bad else (400,))


class FakeShop(BaseHTTPRequestHandler):
    seen, pages = [], {}

    def do_GET(self):
        self.seen.append((self.headers["Host"], self.path))
        status, kind, body = self.pages.get(self.path, (404, "text/plain", b""))
        self.send_response(status)
        if status == 302:
            self.send_header("Location", body.decode())
            body = b""
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *_):
        pass


class ShopTest(Base):
    def setUp(self):
        super().setUp()
        fake = ThreadingHTTPServer(("127.0.0.1", 0), FakeShop)
        threading.Thread(target=fake.serve_forever, daemon=True).start()
        self.addCleanup(fake.server_close)
        self.addCleanup(fake.shutdown)
        FakeShop.seen.clear()
        FakeShop.pages = {}
        self.shop = self.server.RequestHandlerClass.shop
        self.real = self.shop._connect
        self.shop._connect = lambda host: self.real(host) if host != "shop.example" else http.client.HTTPConnection("127.0.0.1", fake.server_port, timeout=5)

    def read(self, url, photo=False):
        return self.call("GET", f"/api/shop{'/photo' if photo else ''}?" + urlencode({"url": url}))

    def html(self, body):
        return (200, "text/html; charset=utf-8", body.encode())

    def test_page(self):
        FakeShop.pages["/pad"] = self.html("""<title>Pad | Shop</title><meta property="og:title" content="Great  Pad &amp; Dock"><meta property="og:image" content="http://shop.example/a.png?v=1">
            <script type="application/ld+json">{broken</script><script type="application/ld+json">{"@graph": [{"@type": "Product", "name": "Pad", "image": ["/b.png", {"url": "/a.png?w=9"}, 5]}]}</script>""")
        self.assertEqual(self.read("https://shop.example/pad"), (200, {"name": "Pad", "photos": [{"url": "https://shop.example/b.png", "label": ""}, {"url": "https://shop.example/a.png?w=9", "label": ""}]}))
        FakeShop.pages["/plain"] = self.html("<title>Only a\n title</title>")
        self.assertEqual(self.read("https://shop.example/plain")[1], {"name": "Only a title", "photos": []})
        FakeShop.pages["/moved"] = (302, "", b"/plain")
        self.assertEqual(self.read("https://shop.example/moved")[1]["name"], "Only a title")
        self.assertEqual(self.call("GET", "/api/shop?url=https://shop.example/pad", password=None)[0], 401)

    def test_shopify(self):
        FakeShop.pages["/en/products/pad"] = self.html('<title>x</title><img src="//cdn.shopify.com/a.jpg">')
        FakeShop.pages["/products/pad.js"] = (200, "text/javascript", json.dumps({"title": "Pad", "images": ["//shop.example/box.jpg", "//shop.example/white.jpg?v=1"],
            "variants": [{"title": "Black", "featured_image": None}, {"title": "White", "featured_image": {"src": "https://shop.example/white.jpg?v=1"}}]}).encode())
        self.assertEqual(self.read("https://shop.example/en/products/pad")[1], {"name": "Pad", "photos": [
            {"url": "https://shop.example/white.jpg?v=1", "label": "White"}, {"url": "https://shop.example/box.jpg", "label": ""}]})

    def test_photo(self):
        FakeShop.pages.update({"/a.jpg": (200, "image/jpeg", JPEG), "/b.jpg": (200, "image/jpeg", b"<html>"), "/no": (403, "text/html", b"")})
        self.assertEqual(self.read("https://shop.example/a.jpg", True), (200, JPEG))
        self.assertEqual(self.read("https://shop.example/b.jpg", True)[0], 502)
        self.assertEqual(self.read("https://shop.example/no")[0], 502)
        self.assertEqual(self.read("https://shop.example/none")[0], 404)

    def test_nothing_at_home(self):
        FakeShop.pages["/in"] = (302, "", b"https://127.0.0.1/admin")
        FakeShop.pages["/round"] = (302, "", b"/round")
        for bad in ("", "x", "http://shop.example/pad", "file:///etc/passwd", "https://shop.example:8080/", "https://a@shop.example/", "https://shop.example/a b", "https://[::1]/", "https://127.0.0.1/",
                    "https://192.168.1.86/", "https://localhost/", "https://100.98.104.63/", "https://169.254.169.254/", "https://2130706433/", "https://[::ffff:10.0.0.1]/", "https://[64:ff9b::a00:1]/", "https://shop.example/in", "https://["):
            self.assertEqual(self.read(bad)[0], 400, bad)
            self.assertEqual(self.read(bad, True)[0], 400, bad)
        self.assertEqual(self.read("https://shop.example/round")[0], 502)
        self.assertTrue(self.shop.public(ipaddress.ip_address("1.1.1.1")) and self.shop.public(ipaddress.ip_address("2606:4700::1111")))

    def test_the_checked_address_is_used(self):
        asked, went = [], []
        names, connect = socket.getaddrinfo, socket.create_connection
        self.addCleanup(setattr, socket, "getaddrinfo", names)
        self.addCleanup(setattr, socket, "create_connection", connect)
        socket.getaddrinfo = lambda host, *a, **k: asked.append(host) or [(2, 1, 6, "", ("1.2.3.4", 443))]
        def refuse(address, *_):
            went.append(address)
            raise OSError
        socket.create_connection = refuse
        with self.assertRaises(crate_server.LookupFailed):
            self.shop.page("https://pads.example/x")
        self.assertEqual((asked, went), (["pads.example"], [("1.2.3.4", 443)]))


if __name__ == "__main__":
    unittest.main()
