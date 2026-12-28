#!/usr/bin/env python3
"""Checks that every link and image inside the built website leads somewhere.

Usage: scripts/check-links.py SITE_DIRECTORY [BASE]
"""
import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit

HOST = "https://jsjohnst.github.io"
root = Path(sys.argv[1])
base = sys.argv[2] if len(sys.argv) > 2 else "/bloodns"


class Page(HTMLParser):
    def __init__(self, text):
        super().__init__()
        self.ids, self.links = set(), []
        self.feed(text)

    def handle_starttag(self, tag, attrs):
        for name, value in attrs:
            if name == "id":
                self.ids.add(value)
            elif name in ("href", "src", "srcset", "data-index") and value:
                self.links.append(value)
            elif name == "alt" and not value:
                self.links.append("missing:alt text")


def address(file):
    path = file.relative_to(root).as_posix()
    return f"{base}/{path.removesuffix('index.html')}"


pages = {address(f): Page(f.read_text()) for f in root.rglob("*.html")}
files = {f"{base}/{f.relative_to(root).as_posix()}" for f in root.rglob("*") if f.is_file()}
broken = 0
for here, page in sorted(pages.items()):
    for link in page.links:
        target = urlsplit(urljoin(HOST + here, link))
        if f"{target.scheme}://{target.netloc}" != HOST and target.scheme != "missing":
            continue  # another website
        path, anchor = unquote(target.path), unquote(target.fragment)
        if path in pages and (not anchor or anchor in pages[path].ids) or path in files:
            continue
        print(f"{here}: {link}")
        broken += 1
print(f"{len(pages)} pages, {broken} broken links")
sys.exit(bool(broken) or not pages)
