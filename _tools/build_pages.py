"""Build the pages that come from _data/cv.yml.

Quarto runs this before every render (see `pre-render` in _quarto.yml). It can
also be run by hand from the repository root:

    python _tools/build_pages.py

Reads   _data/cv.yml, _data/publications.yml
Writes  _data/presentations.yml   the list on the Presentations page
        teaching/index.qmd        the Teaching page
        cv/index.qmd              the CV page
        _recent.md                the recent publications and presentations on the home page

Edit _data/cv.yml and _data/publications.yml, not the four files this writes: they are overwritten.
Needs PyYAML (`pip install pyyaml`).
"""
import datetime
import re
import sys
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent
CV_PDF = "/assets/pdf/cv.pdf"
RECENT_PUBLICATIONS = 4   # how many the home page shows
RECENT_PRESENTATIONS = 5
GENERATED = "<!-- Generated from _data/cv.yml by _tools/build_pages.py. Edit cv.yml, not this file. -->\n"

# ---------------------------------------------------------------- helpers

def pdf_button(url, label="PDF"):
    """A PDF link drawn as the site's button (class pub-btn, see styles.css)."""
    return (f'<a href="{url}" class="pub-btn" target="_blank" rel="noopener">'
            f'<i class="bi bi-file-earmark-pdf"></i> {label}</a>')


MD_SPECIAL = re.compile(r"([\\`*_{}\[\]<>#|$~^])")
KEPT_TAGS = re.compile(r"\\<(/?)(i|em|b|strong|sub|sup)\\>")
BARE_URL = re.compile(r"https?://[^\s<>()]+[^\s<>().,;:]")
EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
LISTING_SPECIAL = re.compile(r"([\\`*_{}\[\]#|$~^])")
ITALIC_TAG = re.compile(r"</?(?:i|em)>")


def md(text):
    """Escape a plain string for Markdown. Simple tags such as <i> are kept."""
    out = MD_SPECIAL.sub(r"\\\1", str(text))
    return KEPT_TAGS.sub(r"<\1\2>", out)


def md_linked(text):
    """Like md(), and bare URLs in the text become links."""
    text = str(text)
    parts, pos = [], 0
    for m in BARE_URL.finditer(text):
        parts.append(md(text[pos:m.start()]))
        parts.append("<" + m.group(0) + ">")
        pos = m.end()
    parts.append(md(text[pos:]))
    return "".join(parts)


def listing_text(text):
    """Text for a field of the listing template (theme/pub-listing.ejs).

    The template HTML-escapes the value and the result is read as Markdown, so
    Markdown characters are escaped here and <i>...</i> becomes *...*.
    """
    text = ITALIC_TAG.sub("\x00", str(text))
    text = LISTING_SPECIAL.sub(r"\\\1", text)
    return text.replace("\x00", "*")


def dump_yaml(obj):
    return yaml.safe_dump(obj, allow_unicode=True, sort_keys=False, width=10000,
                          default_flow_style=False)


def front_matter(meta):
    return "---\n" + dump_yaml(meta) + "---\n\n" + GENERATED


def write(relative, text):
    """Write only when the content changed, so that a preview does not loop."""
    path = ROOT / relative
    path.parent.mkdir(parents=True, exist_ok=True)
    if path.exists() and path.read_text(encoding="utf-8") == text:
        return
    path.write_text(text, encoding="utf-8", newline="\n")
    print("build_pages: wrote", relative)


def table(rows, widths=(20, 80)):
    """Two-column table without a header row, with fixed column widths."""
    lines = ["|" + "|".join("  " for _ in widths) + "|",
             "|" + "|".join("---" for _ in widths) + "|"]
    for left, right in rows:
        lines.append(f"| {left} | {right} |")
    lines += ["", f': {{tbl-colwidths="[{",".join(str(w) for w in widths)}]"}}']
    return "\n".join(lines) + "\n"


def download_url(value):
    """Address of a talk's PDF, from the `download` field of cv.yml.

    A full URL or a path from the site root is used as it is. `assets/...` is
    taken from the site root. A bare file name is looked for in
    assets/files/presentations/.
    """
    if not value:
        return None
    value = str(value)
    if "://" in value or value.startswith("/"):
        return value
    if value.startswith("assets/"):
        return "/" + value
    return "/assets/files/presentations/" + value


def section(cv, title):
    for sec in cv:
        if sec["title"] == title:
            return sec
    raise SystemExit(f"build_pages: _data/cv.yml has no section titled {title!r}")


# ---------------------------------------------------------------- pages

def presentations_yaml(cv, self_name):
    items = []
    for p in section(cv, "Presentations & Posters")["contents"]:
        item = {
            "authors": listing_text(", ".join(p.get("authors") or [self_name])),
            "year": p["year"],
            "title": listing_text(p["title"]),
        }
        venue = p.get("venue") or p.get("institution")
        if venue:
            item["journal"] = listing_text(venue)
        pdf = download_url(p.get("download"))
        if pdf:
            item["pdf"] = pdf
        if p.get("tags"):
            item["categories"] = list(p["tags"])
        items.append(item)
    return ("# Generated from _data/cv.yml by _tools/build_pages.py. Edit cv.yml, not this file.\n"
            + dump_yaml(items))


def teaching_page(cv):
    groups = []

    for row in section(cv, "Teaching Experience")["contents"]:
        institution = row.get("institution", "")
        name = "Grinnell College" if "Grinnell College" in institution else "UCLA"

        if not groups or groups[-1][0] != name:
            groups.append((name, []))

        groups[-1][1].append(row)

    out = [front_matter({
        "title": "Teaching",
        "title-block-banner": False,
        "toc": False
    })]

    for name, rows in groups:
        out.append(f"## {md(name)}\n")

        entries = []

        for r in rows:
            year = md(r.get("year", ""))
            role = md(r.get("title", ""))
            details = r.get("institution", "")

            # Separate course and faculty information.
            course, separator, faculty = details.partition(f", {name}")
            code, comma, course_title = course.partition(",")

            if separator and comma and course_title.strip():
                date_cell = (
                    f'<span class="teaching-date">{year}</span><br>'
                    f'<span class="teaching-code">{md(code.strip())}</span>'
                )

                content = (
                    f'<strong class="teaching-course">'
                    f'{md(course_title.strip())}</strong><br>'
                    f'<span class="teaching-role">{role}</span>'
                )

                faculty = faculty.removeprefix(".").strip()

                if faculty:
                    content += (
                        f'<br><span class="teaching-faculty">'
                        f'{md(faculty)}</span>'
                    )

            else:
                # Preserve differently formatted entries.
                date_cell = year
                content = (
                    f'<strong class="teaching-course">{role}</strong>'
                    f'<br>{md(details)}'
                )

            entries.append((date_cell, content))

        out.append(table(entries))

    return "\n".join(out)


def cv_entry(entry):
    """Right-hand cell of one row of a time_table section."""
    lines = []
    if entry.get("title"):
        lines.append(f"**{md(entry['title'])}**")
    if entry.get("authors"):
        lines.append(md(", ".join(entry["authors"])))
    if entry.get("institution"):
        lines.append(md_linked(entry["institution"]))
    if entry.get("venue"):
        lines.append(md(entry["venue"]))
    for item in entry.get("items", []):
        lines.append(md(item))
    pdf = download_url(entry.get("download"))
    if pdf:
        lines.append(pdf_button(pdf))
    return "<br>".join(lines)


def cv_page(cv):
    out = [front_matter({"title": "CV", "title-block-banner": False}),
           pdf_button(CV_PDF, "CV (PDF)") + "\n"]
    for sec in cv:
        out.append(f"## {md(sec['title'])}\n")
        kind, contents = sec["type"], sec["contents"]
        if kind == "map":
            out.append(table((f"**{md(c['name'])}**",
                              f"<{c['value']}>" if EMAIL.match(str(c["value"])) else md_linked(c["value"]))
                             for c in contents))
        elif kind == "time_table":
            out.append(table((md(c.get("year", "")), cv_entry(c)) for c in contents))
        elif kind == "list":
            out.append("\n".join(f"- {md_linked(c)}" for c in contents) + "\n")
        elif kind == "nested_list":
            lines = []
            for c in contents:
                lines.append(f"- {md(c['title'])}")
                lines += [f"    - {md(i)}" for i in c.get("items", [])]
            out.append("\n".join(lines) + "\n")
        else:
            raise SystemExit(f"build_pages: unknown CV section type {kind!r} in {sec['title']!r}")
    return "\n".join(out)


MONTHS = {m: i + 1 for i, m in enumerate(
    ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"])}
TALK_DAY = re.compile(r",\s*([A-Z][a-z]{2})[a-z]*\.?\s+(\d{1,2})$")


def talk_date(talk):
    """Date of a talk, from its year and a venue that ends in a day such as ", Jan. 8"."""
    m = TALK_DAY.search(str(talk.get("venue", "")))
    if not m or m.group(1) not in MONTHS:
        return None
    try:
        return datetime.date(int(talk["year"]), MONTHS[m.group(1)], int(m.group(2)))
    except (ValueError, TypeError):
        return None


def recent_page(cv):
    """The newest publications and presentations, for the home page (index.qmd includes it).

    Both lists are taken from the top of their source, which is ordered newest first.
    The fields of publications.yml are already Markdown.
    """
    out = [GENERATED.replace("_data/cv.yml", "_data/cv.yml and _data/publications.yml")
                    .replace("Edit cv.yml", "Edit those"),
           "## Recent publications\n", "::: {.recent-list}"]
    pubs = yaml.safe_load((ROOT / "_data" / "publications.yml").read_text(encoding="utf-8"))
    for p in pubs[:RECENT_PUBLICATIONS]:
        title = f"[{p['title']}]({p['path']})" if p.get("path") else p["title"]
        bits = [p["authors"]]
        if p.get("journal"):
            where = f"*{p['journal']}*"
            if p.get("volume"):
                where += f" {p['volume']}" + (f"({p['issue']})" if p.get("issue") else "")
            if p.get("pages"):
                where += f": {p['pages']}"
            bits.append(where)
        year = str(p["year"])
        bits.append(year if year.isdigit() else year.capitalize())
        line = f"- **{title}**<br>" + ". ".join(bits) + "."
        if p.get("pdf"):
            line += " " + pdf_button(p["pdf"])
        out.append(line)
    out += ["", "[All publications](publications/index.qmd)", ":::", ""]

    talks = section(cv, "Presentations & Posters")["contents"][:RECENT_PRESENTATIONS]
    today = datetime.date.today()
    upcoming = any((talk_date(t) or today) > today for t in talks)
    out += ["## Recent and upcoming presentations\n" if upcoming else "## Recent presentations\n",
            "::: {.recent-list}"]
    for t in talks:
        bits = []
        if t.get("authors"):
            bits.append(md(", ".join(t["authors"])))
        venue = t.get("venue") or t.get("institution")
        bits.append(f"{md(venue)}, {t['year']}" if venue else str(t["year"]))
        line = f"- **{md(t['title'])}**<br>" + ". ".join(bits) + "."
        pdf = download_url(t.get("download"))
        if pdf:
            line += " " + pdf_button(pdf)
        out.append(line)
    out += ["", "[All presentations](presentations/index.qmd)", ":::", ""]
    return "\n".join(out)


def main():
    cv = yaml.safe_load((ROOT / "_data" / "cv.yml").read_text(encoding="utf-8"))
    names = [c["value"] for c in section(cv, "General Information")["contents"] if c["name"] == "Full Name"]
    if not names:
        raise SystemExit("build_pages: General Information in _data/cv.yml has no Full Name")
    write("_data/presentations.yml", presentations_yaml(cv, names[0]))
    write("teaching/index.qmd", teaching_page(cv))
    write("cv/index.qmd", cv_page(cv))
    write("_recent.md", recent_page(cv))


if __name__ == "__main__":
    sys.exit(main())
