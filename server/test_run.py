"""Automatic updates, against a pretend GitHub. Run with: python3 -m unittest discover server"""
import io
import json
import os
import shutil
import socket
import sqlite3
import tarfile
import tempfile
import threading
import unittest
import urllib.error
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from unittest import mock

import run

ROOT = Path(__file__).resolve().parent.parent


def free_port():
    while True:
        with socket.socket() as a, socket.socket() as b:
            a.bind(("127.0.0.1", 0))
            try:
                b.bind(("127.0.0.1", a.getsockname()[1] + 1))
                return a.getsockname()[1]
            except (OSError, OverflowError):
                pass


class GitHub(BaseHTTPRequestHandler):
    commit, files, token, seen = "", {}, "", []

    def do_GET(self):
        self.seen.append((self.path, self.headers.get("Authorization")))
        if self.path.startswith("/download/"):
            out = io.BytesIO()
            with tarfile.open(fileobj=out, mode="w:gz") as tar:
                for name, data in self.files.items():
                    info = tarfile.TarInfo(f"repo-abc/{name}")
                    info.size = len(data)
                    tar.addfile(info, io.BytesIO(data))
            return self.answer(200, out.getvalue())
        if self.token and self.headers.get("Authorization") != f"Bearer {self.token}":
            return self.answer(404, b"{}")
        if self.path == "/repos/me/crate/commits/main":
            return self.answer(200, self.commit.encode())
        self.send_response(302)
        self.send_header("Location", f"http://127.0.0.1:{self.server.server_port}/download/x")
        self.send_header("Content-Length", "0")
        self.end_headers()

    def answer(self, status, body):
        self.send_response(status)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *_):
        pass


class UpdateTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.data = Path(tmp.name) / "data"
        self.data.mkdir()
        self.image = Path(tmp.name) / "image"
        for part in ("web", "server"):
            shutil.copytree(ROOT / part, self.image / part, ignore=shutil.ignore_patterns("test_*", "__pycache__"))
        self.files = {str(p.relative_to(self.image)): p.read_bytes() for p in run.app_files(self.image)}
        self.github = type("H", (GitHub,), {"commit": "a" * 40, "files": dict(self.files), "seen": []})
        server = ThreadingHTTPServer(("127.0.0.1", 0), self.github)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        self.addCleanup(server.server_close)
        self.addCleanup(server.shutdown)
        self.addCleanup(mock.patch.stopall)
        mock.patch.multiple(run, BUILT_IN=self.image, DATA=self.data, APP=self.data / "app", PORT=free_port(),
                            REPO="me/crate", API=f"http://127.0.0.1:{server.server_port}", log=lambda text: None).start()
        mock.patch.dict(os.environ, {"CRATE_PASSWORD": "password"}).start()

    def runner(self):
        r = run.Runner()
        r.begin()
        self.addCleanup(lambda: run.stop(r.process))
        self.assertTrue(run.works(r.process, run.PORT))
        return r

    def push(self, letter, **files):
        self.github.commit = letter * 40
        self.github.files = {**self.files, **{k.replace("__", "/").replace("_dot_", "."): v for k, v in files.items()}}

    def page(self):
        with run.urllib.request.urlopen(f"http://127.0.0.1:{run.PORT}/", timeout=5) as r:
            return r.read()

    def test_a_new_commit_is_installed_and_survives_a_restart(self):
        r = self.runner()
        self.push("b", web__index_dot_html=b"new page")
        r.check()
        self.assertEqual(self.page(), b"new page")
        copies = list((self.data / "backups").glob("before-update-*.db"))
        self.assertEqual(len(copies), 1)
        self.assertEqual(sqlite3.connect(copies[0]).execute("PRAGMA integrity_check").fetchone()[0], "ok")
        run.stop(r.process)
        again = self.runner()
        self.assertEqual(self.page(), b"new page")
        asked = len(self.github.seen)
        again.check()
        self.assertEqual(len(self.github.seen), asked + 1)  # no second download

    def test_nothing_restarts_when_only_other_files_changed(self):
        r = self.runner()
        before = r.process.pid
        self.push("b", README_dot_md=b"hello")
        r.check()
        self.assertEqual(r.process.pid, before)
        self.assertEqual(r.state["commit"], "b" * 40)

    def test_a_version_that_does_not_start_is_skipped(self):
        r = self.runner()
        before = r.process.pid
        self.push("b", server__crate_server_dot_py=b"raise SystemExit(1)")
        r.check()
        self.assertEqual(r.process.pid, before)
        self.assertTrue(run.works(r.process, run.PORT))
        self.assertEqual(r.state["skip"], "b" * 40)
        self.push("c", web__index_dot_html=b"fixed")
        r.check()
        self.assertEqual(self.page(), b"fixed")

    def test_a_version_that_fails_with_this_collection_is_undone(self):
        r = self.runner()
        code = self.files["server/crate_server.py"].replace(b"def main():\n", b"def main():\n    if (Path(os.environ['CRATE_DATA']) / 'backups').exists(): sys.exit(1)\n")
        self.push("b", server__crate_server_dot_py=code)
        r.check()
        self.assertTrue(run.works(r.process, run.PORT))
        self.assertEqual((r.folder, r.state["skip"]), (self.image, "b" * 40))

    def test_a_private_repository_needs_the_token(self):
        self.github.token = "secret"
        r = self.runner()
        self.push("b", web__index_dot_html=b"new page")
        with self.assertRaises(urllib.error.HTTPError):
            r.check()
        (self.data / "github-token").write_text("secret\n")
        r.check()
        self.assertEqual(self.page(), b"new page")
        self.assertEqual([auth for path, auth in self.github.seen if path.startswith("/download/")], [None])

    def test_being_told_to_slow_down_is_not_a_missing_token(self):
        def error(code, **headers):
            return urllib.error.HTTPError("", code, "", {k.replace("_", "-"): v for k, v in headers.items()}, None)
        self.assertFalse(run.refused(error(403, **{"X_RateLimit_Remaining": "0"})))
        self.assertTrue(run.refused(error(403)))
        self.assertTrue(run.refused(error(404)))
        self.assertFalse(run.refused(OSError("no connection")))

    def test_a_newer_image_wins_over_an_older_download(self):
        r = self.runner()
        self.push("b", web__index_dot_html=b"downloaded")
        r.check()
        run.stop(r.process)
        (self.image / "web" / "index.html").write_bytes(b"newer image")
        self.runner()
        self.assertEqual(self.page(), b"newer image")

    def test_files_outside_the_app_are_left_out(self):
        self.push("b", web__x___dot_=b"")
        self.github.files["web/../../../evil"] = b"x"
        folder = run.download("b" * 40)
        self.assertFalse(list(self.data.rglob("evil")))
        self.assertEqual({p.name for p in folder.iterdir()}, {"web", "server"})


if __name__ == "__main__":
    unittest.main()
