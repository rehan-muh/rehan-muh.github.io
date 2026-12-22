"""Keep the About page CV link portable across hosting paths."""

from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
page = ROOT / "_site" / "index.html"

html = page.read_text(encoding="utf-8")

old = 'href="/assets/pdf/cv.pdf"'
new = 'href="assets/pdf/cv.pdf"'

if old in html:
    page.write_text(
        html.replace(old, new),
        encoding="utf-8"
    )
    print("About page CV link corrected.")
elif new in html:
    print("About page CV link already correct.")
else:
    raise RuntimeError("About page CV link not found.")
