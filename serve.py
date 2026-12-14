#!/usr/bin/env python3
"""Static dev server that never caches, so edits show up on a normal refresh.

    python3 serve.py          # http://localhost:8000
    python3 serve.py 3000     # another port
"""
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer


class NoCache(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store, max-age=0")
        super().end_headers()


port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
print(f"Serving on http://localhost:{port} (no cache)")
ThreadingHTTPServer(("", port), NoCache).serve_forever()
