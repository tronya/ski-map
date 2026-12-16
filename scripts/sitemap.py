#!/usr/bin/env python3
"""Builds sitemap.xml for the ski map's pages (/ski-map/, /ski-map/plai/ ...).

Served at https://tronya.github.io/ski-map/sitemap.xml; the main site's robots.txt points to it.
Pages marked noindex (the dashboard) are left out. lastmod comes from git when it is available.

    python3 scripts/sitemap.py > sitemap.xml   # what the deploy does
"""
import os
import re
import subprocess
from xml.sax.saxutils import escape

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = "https://tronya.github.io/ski-map"
SKIP_DIRS = {".git", ".github", "scripts", "node_modules"}


def lastmod(path):
    try:
        out = subprocess.run(["git", "log", "-1", "--format=%cs", "--", path], cwd=ROOT,
                             capture_output=True, text=True, timeout=10).stdout.strip()
        return out or None
    except Exception:
        return None


def pages():
    for dirpath, dirs, files in os.walk(ROOT):
        dirs[:] = sorted(d for d in dirs if d not in SKIP_DIRS and not d.startswith("."))
        if "index.html" not in files:
            continue
        html = open(os.path.join(dirpath, "index.html"), encoding="utf-8").read()
        if re.search(r'<meta[^>]+name="robots"[^>]+noindex', html):
            continue
        rel = os.path.relpath(dirpath, ROOT)
        yield ("/" if rel == "." else f"/{rel}/"), lastmod(dirpath)


def sitemap():
    rows = []
    for url, mod in pages():
        row = f"  <url><loc>{escape(BASE + url)}</loc>"
        if mod:
            row += f"<lastmod>{mod}</lastmod>"
        rows.append(row + "</url>")
    return ('<?xml version="1.0" encoding="UTF-8"?>\n'
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
            + "\n".join(rows) + "\n</urlset>\n")


if __name__ == "__main__":
    print(sitemap(), end="")
