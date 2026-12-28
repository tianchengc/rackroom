#!/usr/bin/env python3
"""Extract public product labels and URLs from a saved Cisco A–Z index page."""

import json
from html.parser import HTMLParser
from pathlib import Path
import sys
from urllib.parse import urljoin, urlsplit

BASE = "https://www.cisco.com"
PRODUCT_PATH = "/c/en/us/products/"


class SeriesIndex(HTMLParser):
    def __init__(self):
        super().__init__()
        self.divs = []
        self.anchor = None
        self.items = []

    def handle_starttag(self, tag, attributes):
        attrs = dict(attributes)
        if tag == "div":
            self.divs.append("list-section" in attrs.get("class", "").split())
        if tag == "a" and any(self.divs) and attrs.get("href"):
            self.anchor = (attrs["href"], [])

    def handle_data(self, text):
        if self.anchor:
            self.anchor[1].append(text)

    def handle_endtag(self, tag):
        if tag == "a" and self.anchor:
            href, parts = self.anchor
            self.anchor = None
            url = urljoin(BASE, href)
            parsed = urlsplit(url)
            name = " ".join("".join(parts).split())
            if parsed.netloc != "www.cisco.com" or not parsed.path.startswith(PRODUCT_PATH):
                raise ValueError("Unexpected series URL: " + url)
            category, slug, _ = parsed.path.removeprefix(PRODUCT_PATH).split("/")
            if not name or not slug or not category:
                raise ValueError("Incomplete series entry: " + url)
            self.items.append((slug, name, category, url))
        if tag == "div" and self.divs:
            self.divs.pop()


def main():
    if len(sys.argv) != 2:
        raise SystemExit("Usage: python3 scripts/import-cisco-series.py saved-cisco-index.html")
    parser = SeriesIndex()
    parser.feed(Path(sys.argv[1]).read_text(encoding="utf-8"))
    parser.close()
    if not parser.items or len({row[3] for row in parser.items}) != len(parser.items):
        raise SystemExit("No series found or duplicate series URLs in the source.")
    lines = [json.dumps(row, ensure_ascii=False) for row in parser.items]
    print("[\n  " + ",\n  ".join(lines) + "\n]")


if __name__ == "__main__":
    main()
