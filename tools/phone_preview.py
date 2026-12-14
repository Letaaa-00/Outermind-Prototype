"""Serve the OuterMind desktop, simulated phone, and a paired demo inbox on a LAN."""
import argparse
import json
import re
import secrets
import sqlite3
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT  # Alex's layout keeps the site at the repo root
STATE = ROOT / ".openai" / "phone-preview"
ROUTE = re.compile(r"/api/phone-inbox/([0-9a-f]{32})")
PHOTO = re.compile(r"data:image/jpeg;base64,[A-Za-z0-9+/=]+")
FIELDS = {"id": 80, "name": 180, "kind": 50, "origin": 100, "detail": 1200,
          "duration": 20, "savedAt": 32, "thumbnail": 180000}


def encode(value):
    return json.dumps(value, ensure_ascii=False).encode()


def valid_source_url(value):
    if not isinstance(value, str) or len(value) > 4096:
        return False
    try:
        url = urlsplit(value)
        return url.scheme in ("http", "https") and bool(url.hostname) and url.username is None and url.password is None
    except ValueError:
        return False


def valid(item):
    return (isinstance(item, dict) and set(item) - {"sourceUrl"} == set(FIELDS)
            and ("sourceUrl" not in item or valid_source_url(item["sourceUrl"]))
            and all(isinstance(item[k], str) and len(item[k]) <= size for k, size in FIELDS.items())
            and re.fullmatch(r"[\w.-]+", item["id"]) and item["name"]
            and re.fullmatch(r"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z", item["savedAt"])
            and (not item["thumbnail"] or PHOTO.fullmatch(item["thumbnail"])))


class Preview(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(DIST), **kwargs)

    def end_headers(self):
        origin = self.headers.get("Origin")
        if origin in self.server.origins:
            self.send_header("Access-Control-Allow-Origin", origin)
            self.send_header("Vary", "Origin")
            self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Content-Type")
            self.send_header("Access-Control-Allow-Private-Network", "true")
        super().end_headers()

    def reply(self, status, data, mime="application/json"):
        self.send_response(status)
        self.send_header("Content-Type", mime)
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_OPTIONS(self):
        self.reply(204, b"")

    def do_GET(self):
        path = urlsplit(self.path).path
        if path == "/mobile-capture/phone-inbox.js":
            return self.reply(200, self.server.config + (DIST / path[1:]).read_bytes(), "text/javascript")
        match = ROUTE.fullmatch(path)
        if not match:
            return super().do_GET()
        with sqlite3.connect(STATE / "inbox.sqlite") as db:
            rows = db.execute("SELECT body FROM items WHERE folder=? ORDER BY saved_at DESC, rowid DESC", match.groups())
            self.reply(200, encode([json.loads(row[0]) for row in rows]))

    def do_POST(self):
        match = ROUTE.fullmatch(urlsplit(self.path).path)
        if not match:
            return self.send_error(404)
        origin = self.headers.get("Origin")
        if origin and origin not in self.server.origins:
            return self.send_error(403)
        try:
            length = int(self.headers.get("Content-Length", 0))
            if not 0 < length <= 4_000_000:
                return self.send_error(413)
            items = json.loads(self.rfile.read(length))
            if not isinstance(items, list) or not 1 <= len(items) <= 100 or not all(map(valid, items)):
                return self.send_error(400)
        except (ValueError, UnicodeError):
            return self.send_error(400)
        with sqlite3.connect(STATE / "inbox.sqlite") as db:
            db.executemany("INSERT INTO items VALUES (?,?,?,?) ON CONFLICT(folder,id) DO UPDATE SET saved_at=excluded.saved_at,body=excluded.body",
                           [(match[1], item["id"], item["savedAt"], json.dumps(item)) for item in items])
        self.reply(200, b"{}")

    def log_request(self, code="-", size="-"):
        pass  # Invite URLs contain the private folder ID.


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--host", required=True)
    parser.add_argument("--port", type=int, default=58432)
    parser.add_argument("--existing-phone", help="Origin of an existing standalone phone preview")
    parser.add_argument("--phone-dir", type=Path, help="Directory served by the standalone phone preview")
    args = parser.parse_args()
    origin = f"http://{args.host}:{args.port}"
    server = ThreadingHTTPServer((args.host, args.port), Preview)
    STATE.mkdir(parents=True, exist_ok=True)
    keyfile = STATE / "folder"
    if not keyfile.exists():
        keyfile.write_text(secrets.token_hex(16))
    with sqlite3.connect(STATE / "inbox.sqlite") as db:
        db.execute("CREATE TABLE IF NOT EXISTS items(folder TEXT,id TEXT,saved_at TEXT,body TEXT,PRIMARY KEY(folder,id))")
    config = "window.outermindPhoneDemo=" + json.dumps({"folder": keyfile.read_text().strip(), "relay": origin + "/api/phone-inbox/"}) + ";\n"
    server.config = config.encode()
    server.origins = {"null", origin}
    phone = origin + "/mobile-capture/index.html"
    if args.existing_phone:
        server.origins.add(args.existing_phone.rstrip("/"))
    if args.phone_dir:
        # Keep the already-open standalone phone URL paired with this desktop.
        (args.phone_dir / "phone-inbox.js").write_bytes(server.config + (DIST / "mobile-capture/phone-inbox.js").read_bytes())
    (DIST / "phone-preview.local.js").write_text(config + "window.outermindPhonePreviewUrl=" + json.dumps(phone) + ";\n")
    print(f"Desktop {origin}/  |  Phone {phone}", flush=True)
    server.serve_forever()
