"""What the container runs: starts the server and, if asked to, keeps it the same as what's on GitHub.

With CRATE_UPDATES=OWNER/REPO, it looks for a new commit on the main branch every few minutes. It downloads web/ and
server/ to /data/app, tries the new version on the side, copies the database to /data/backups, and switches. If the
new version doesn't start, the one before it carries on and that commit is skipped. A private repository needs a
read-only token in /data/github-token. This file, Python and the compose file come with the image: those only change
when the image is built again.
"""
import hashlib
import json
import os
import shutil
import signal
import sqlite3
import subprocess
import sys
import tarfile
import tempfile
import threading
import time
import urllib.error
import urllib.request
from datetime import datetime
from pathlib import Path

BUILT_IN = Path(__file__).resolve().parent.parent
DATA = Path(os.environ.get("CRATE_DATA", "data")).resolve()
APP = DATA / "app"
PORT = int(os.environ.get("CRATE_PORT", "8765"))
REPO = os.environ.get("CRATE_UPDATES", "").strip()
MINUTES = max(1.0, float(os.environ.get("CRATE_UPDATE_MINUTES") or 5))
API = os.environ.get("CRATE_GITHUB_API", "https://api.github.com")  # changed only by the tests
MAX_DOWNLOAD = 200 * 1024 * 1024
KEEP_COPIES = 5


def refused(e):
    """True if GitHub wants a (better) token, not when it only says to slow down."""
    return isinstance(e, urllib.error.HTTPError) and (
        e.code in (401, 404) or e.code == 403 and e.headers.get("X-RateLimit-Remaining") != "0")


def log(text):
    print(f"Updates: {text}", flush=True)


def app_files(folder):
    return sorted(p for part in ("web", "server") for p in (folder / part).rglob("*")
                  if p.is_file() and "__pycache__" not in p.parts and not p.name.startswith("test_"))


def digest(folder):
    """The same for two copies of the same version, wherever they are."""
    h = hashlib.sha256()
    for p in app_files(folder):
        h.update(f"{p.relative_to(folder)}\0{p.stat().st_size}\0".encode() + p.read_bytes())
    return h.hexdigest()[:16]


def github(path, accept, timeout=30):
    request = urllib.request.Request(f"{API}/repos/{REPO}/{path}", headers={"Accept": accept, "User-Agent": "crate-server"})
    try:
        token = (DATA / "github-token").read_text().strip()
    except FileNotFoundError:
        token = ""
    if token:  # not passed on when GitHub redirects to its download server
        request.add_unredirected_header("Authorization", f"Bearer {token}")
    return urllib.request.urlopen(request, timeout=timeout)


def latest():
    with github("commits/main", "application/vnd.github.sha") as r:
        commit = r.read(100).decode().strip()
    if len(commit) != 40 or set(commit) - set("0123456789abcdef"):
        raise ValueError("GitHub's answer isn't a commit")
    return commit


def download(commit):
    """Puts the commit's web/ and server/ in /data/app/DIGEST."""
    APP.mkdir(parents=True, exist_ok=True)
    partial = Path(tempfile.mkdtemp(prefix="partial-", dir=APP))
    try:
        size = 0
        with github(f"tarball/{commit}", "application/vnd.github+json", 120) as r, tarfile.open(fileobj=r, mode="r|gz") as tar:
            for member in tar:
                parts = member.name.split("/")[1:]  # inside one folder named after the commit
                if not member.isfile() or len(parts) < 2 or parts[0] not in ("web", "server") or ".." in parts or parts[-1].startswith("test_"):
                    continue
                size += member.size
                if size > MAX_DOWNLOAD:
                    raise ValueError("the download is too large")
                target = partial.joinpath(*parts)
                target.parent.mkdir(parents=True, exist_ok=True)
                with target.open("wb") as f:
                    shutil.copyfileobj(tar.extractfile(member), f)
        for needed in ("web/index.html", "web/sw.js", "server/crate_server.py"):
            if not (partial / needed).is_file():
                raise ValueError(f"{needed} is missing")
        partial.chmod(0o755)
        folder = APP / digest(partial)
        if folder.exists():
            shutil.rmtree(folder)
        partial.rename(folder)
        return folder
    finally:
        shutil.rmtree(partial, ignore_errors=True)


def start(folder, port=None, data=None):
    port, data = port or PORT, data or DATA
    env = {**os.environ, "CRATE_DATA": str(data), "CRATE_PORT": str(port), "CRATE_WEB": str(folder / "web"), "PYTHONDONTWRITEBYTECODE": "1"}
    return subprocess.Popen([sys.executable, str(folder / "server" / "crate_server.py")], env=env)


def stop(process):
    process.terminate()
    try:
        process.wait(10)
    except subprocess.TimeoutExpired:
        process.kill()
        process.wait()


def works(process, port=None, seconds=30):
    port = port or PORT
    end = time.monotonic() + seconds
    while time.monotonic() < end and process.poll() is None:
        try:
            with urllib.request.urlopen(f"http://127.0.0.1:{port}/api/info", timeout=5) as r:
                info = json.load(r)
            with urllib.request.urlopen(f"http://127.0.0.1:{port}/", timeout=5) as r:
                return info.get("app") == "crate-server" and r.status == 200 and process.poll() is None
        except (OSError, ValueError):
            time.sleep(0.3)
    return False


def try_out(folder):
    """Runs it on another port with an empty collection, while the real one keeps going."""
    with tempfile.TemporaryDirectory(prefix="partial-", dir=APP) as empty:
        process = start(folder, PORT + 1, Path(empty))
        try:
            return works(process, PORT + 1)
        finally:
            stop(process)


def copy_database():
    if not (DATA / "crate.db").exists():
        return
    folder = DATA / "backups"
    folder.mkdir(exist_ok=True)
    db = sqlite3.connect(DATA / "crate.db", timeout=30)
    try:
        db.execute("VACUUM INTO ?", (str(folder / f"before-update-{datetime.now():%Y-%m-%d-%H%M%S}.db"),))
    finally:
        db.close()
    for old in sorted(folder.glob("before-update-*.db"))[:-KEEP_COPIES]:
        old.unlink()


class Runner:
    def __init__(self):
        self.lock = threading.Lock()  # held while switching, so the main thread doesn't take that for a crash
        self.image = digest(BUILT_IN)
        try:
            self.state = json.loads((APP / "state.json").read_text())
        except (OSError, ValueError):
            self.state = {}
        self.folder = BUILT_IN
        # A newly built image wins over what an older one downloaded
        if REPO and self.state.get("image") == self.image and (APP / self.state.get("folder", "-") / "server").is_dir():
            self.folder = APP / self.state["folder"]
        self.process = None
        self.problem = None

    def save(self, **changes):
        self.state = {**self.state, **changes, "image": self.image}
        APP.mkdir(parents=True, exist_ok=True)
        partial = APP / "state.partial"
        partial.write_text(json.dumps(self.state))
        partial.replace(APP / "state.json")

    def begin(self):
        self.process = start(self.folder)
        if self.folder != BUILT_IN and not works(self.process):
            log("the downloaded version doesn't start any more; using the one in the image")
            stop(self.process)
            self.save(folder="", skip=self.state.get("commit"), commit="")
            self.folder = BUILT_IN
            self.process = start(self.folder)

    def check(self):
        commit = latest()
        if self.state.get("image") == self.image and commit in (self.state.get("commit"), self.state.get("skip")):
            return
        new = download(commit)
        if digest(new) == digest(self.folder):  # only the README or the Mac app changed, say
            if new != self.folder:
                shutil.rmtree(new)
            self.save(commit=commit, folder="" if self.folder == BUILT_IN else self.folder.name)
            log(f"up to date with {commit[:7]}")
            return
        if not try_out(new):
            shutil.rmtree(new)
            self.save(skip=commit)
            log(f"{commit[:7]} doesn't start, so it's skipped. The version before it keeps running")
            return
        copy_database()  # if this fails, nothing has changed yet and the next check tries again
        with self.lock:
            before = self.folder
            stop(self.process)
            self.process = start(new)
            if works(self.process):
                self.folder = new
                self.save(commit=commit, folder=new.name)
                log(f"now running {commit[:7]}")
            else:
                stop(self.process)
                self.process = start(before)
                self.save(skip=commit)
                log(f"{commit[:7]} didn't work with your collection, so the version before it is running again")
        for old in APP.iterdir():
            if old.is_dir() and old != self.folder:
                shutil.rmtree(old, ignore_errors=True)

    def keep_checking(self):
        while True:
            try:
                self.check()
                self.problem = None
            except Exception as e:  # no connection, a full disk: try again later
                problem = str(e)
                if refused(e):
                    problem = f"GitHub refused ({e.code}). A private repository needs a working token in {DATA / 'github-token'}"
                if problem != self.problem:  # not the same line every few minutes
                    log(f"couldn't check: {problem}")
                self.problem = problem
            time.sleep(MINUTES * 60)

    def run(self):
        def quit_(*_):
            stop(self.process)
            os._exit(0)
        self.begin()
        signal.signal(signal.SIGTERM, quit_)
        signal.signal(signal.SIGINT, quit_)
        if REPO:
            log(f"following {REPO}, every {MINUTES:g} minutes")
            threading.Thread(target=self.keep_checking, daemon=True).start()
        while True:
            time.sleep(1)
            with self.lock:
                code = self.process.poll()
            if code is not None:
                sys.exit(code or 1)  # Docker starts the container again


if __name__ == "__main__":
    if sys.argv[1:] == ["--check"]:  # for the installer: can this container see the repository?
        try:
            print("ok" if latest() else "")
        except Exception as e:
            print("refused" if refused(e) else "unreachable")
        sys.exit()
    if not os.environ.get("CRATE_PASSWORD"):
        sys.exit("Set CRATE_PASSWORD to the password your devices will use.")
    Runner().run()
