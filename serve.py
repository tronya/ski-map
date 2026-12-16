#!/usr/bin/env python3
"""Local dev server for the ski map, configured from .env.

On GitHub Pages this repo is served at https://tronya.github.io/ski-map/, and the pages use
absolute /ski-map/ paths (<base href="/ski-map/">). So locally the repo is served under
/ski-map/ too, plus:
  /ski-map/config.js     built on the fly from .env (see scripts/site_config.py)
  /                      redirects to /ski-map/

    cp .env.example .env    # fill in MAPBOX_TOKEN once
    python3 serve.py        # then open http://localhost:5181/ski-map/
"""
import http.server
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "scripts"))
import site_config  # noqa: E402

ROOT = os.path.dirname(os.path.abspath(__file__))
PREFIX = "/ski-map"

LOCAL_HOSTS = {"localhost", "127.0.0.1", "[::1]"}


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=ROOT, **kw)

    # Only answer requests addressed to this machine: a web page on another site could otherwise point its own
    # domain at 127.0.0.1 (DNS rebinding) and read what this server returns.
    def _host_ok(self):
        host = (self.headers.get("Host") or "").strip().lower()
        name = host.rsplit(":", 1)[0] if not host.endswith("]") else host
        if name in LOCAL_HOSTS:
            return True
        super().send_error(403, "Only localhost")
        return False

    def do_HEAD(self):
        if self._host_ok():
            super().do_HEAD()

    def do_GET(self):
        if not self._host_ok():
            return
        path = self.path.split("?")[0]
        if path in ("/", PREFIX):
            self.send_response(302)
            self.send_header("Location", PREFIX + "/")
            self.end_headers()
            return
        if not path.startswith(PREFIX + "/"):
            return self.send_error(404)
        if path == PREFIX + "/config.js":
            body = site_config.config_js().encode()
            self.send_response(200)
            self.send_header("Content-Type", "text/javascript; charset=utf-8")
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(body)
            return
        self.path = self.path[len(PREFIX):]
        return super().do_GET()

    # Local dev: make the browser check every file again, so a changed file shows on a normal reload.
    def send_header(self, key, value):
        if key.lower() == "cache-control":
            self._cache_set = True
        super().send_header(key, value)

    def end_headers(self):
        if not getattr(self, "_cache_set", False):
            super().send_header("Cache-Control", "no-cache")
        self._cache_set = False
        super().end_headers()


if __name__ == "__main__":
    site_config.load_env()
    port = int(sys.argv[1]) if len(sys.argv) > 1 else int(site_config.get("PORT") or 5181)
    missing = [k for k in site_config.PUBLIC if not site_config.get(k)]
    if missing:
        print("Not set in .env: " + ", ".join(missing))
    print(f"Ski map: http://localhost:{port}{PREFIX}/")
    http.server.ThreadingHTTPServer(("127.0.0.1", port), Handler).serve_forever()
