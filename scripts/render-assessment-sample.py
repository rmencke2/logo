#!/usr/bin/env python3
"""Render a sample assessment markdown file to branded HTML, PDF, and DOCX.

Markdown is the source. PDF is the shareable file. DOCX is the editable copy.
No new package is required for HTML or PDF. DOCX uses the Python standard library.
"""

import html
import re
import subprocess
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
LOGO = (ROOT / "docs/assessments/export/logo.svg").read_text()
CHROME = "google-chrome"

CSS = """
@page { size: A4; margin: 18mm 16mm 20mm; }
* { box-sizing: border-box; }
html { font-size: 11pt; }
body { margin: 0; color: #1c1917; font-family: "Source Sans 3", "Segoe UI", sans-serif; line-height: 1.45; }
.cover { margin-bottom: 8mm; }
.brand { display: flex; align-items: center; gap: 10px; }
.brand svg { width: 28px; height: 28px; }
.word { font-weight: 700; letter-spacing: -0.03em; font-size: 18px; }
.word span { color: #C65D3B; }
.kicker { margin-top: 8mm; color: #C65D3B; font-size: 12px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; }
h1 { font-size: 28px; line-height: 1.15; letter-spacing: -0.03em; margin: 6px 0 8px; max-width: 16em; }
.lede { font-size: 14px; max-width: 38em; color: #44403c; }
.meta { margin-top: auto; border-top: 1px solid #e7e5e4; padding-top: 12px; color: #57534e; font-size: 11px; }
h2 { font-size: 18px; letter-spacing: -0.02em; margin: 22px 0 8px; padding-top: 8px; border-top: 2px solid #C65D3B; }
h3 { font-size: 14px; margin: 16px 0 6px; }
p { margin: 0 0 8px; }
ul, ol { margin: 0 0 10px; padding-left: 18px; }
li { margin: 2px 0; }
table { width: 100%; border-collapse: collapse; margin: 8px 0 14px; font-size: 10pt; }
th, td { border-bottom: 1px solid #e7e5e4; text-align: left; vertical-align: top; padding: 6px 8px 6px 0; }
th { font-size: 10px; letter-spacing: 0.04em; text-transform: uppercase; color: #57534e; }
code, pre { font-family: "IBM Plex Mono", ui-monospace, monospace; font-size: 9.5pt; }
pre { background: #faf7f5; border-left: 3px solid #C65D3B; padding: 10px 12px; white-space: pre-wrap; }
a { color: #9a3412; text-decoration: none; }
.banner { background: #faf7f5; border: 1px solid #e7e5e4; padding: 10px 12px; margin: 0 0 12px; }
"""


def inline(text):
    text = html.escape(text)
    text = re.sub(r"`([^`]+)`", r"<code>\1</code>", text)
    text = re.sub(r"\*\*([^*]+)\*\*", r"<strong>\1</strong>", text)
    text = re.sub(r"\[([^\]]+)\]\(([^)]+)\)", r'<a href="\2">\1</a>', text)
    return text


def markdown_to_body(md):
    lines = md.splitlines()
    title = "Influzer AI Business Assessment"
    for line in lines:
        if line.startswith("# "):
            title = line[2:].strip()
            break
    out = []
    i = 0
    paragraph = []
    in_code = False
    code = []
    list_tag = None

    def flush_p():
        nonlocal paragraph
        if paragraph:
            out.append("<p>" + inline(" ".join(paragraph)) + "</p>")
            paragraph = []

    def close_list():
        nonlocal list_tag
        if list_tag:
            out.append(f"</{list_tag}>")
            list_tag = None

    while i < len(lines):
        line = lines[i]
        if line.startswith("```"):
            flush_p()
            close_list()
            if in_code:
                out.append("<pre>" + html.escape("\n".join(code)) + "</pre>")
                code = []
                in_code = False
            else:
                in_code = True
            i += 1
            continue
        if in_code:
            code.append(line)
            i += 1
            continue
        if line.startswith("|") and i + 1 < len(lines) and re.match(r"^\|\s*-+", lines[i + 1]):
            flush_p()
            close_list()
            rows = []
            while i < len(lines) and lines[i].startswith("|"):
                cells = [c.strip() for c in lines[i].strip().strip("|").split("|")]
                rows.append(cells)
                i += 1
            head, body = rows[0], rows[2:]
            out.append("<table><thead><tr>" + "".join(f"<th>{inline(c)}</th>" for c in head) + "</tr></thead><tbody>")
            for row in body:
                out.append("<tr>" + "".join(f"<td>{inline(c)}</td>" for c in row) + "</tr>")
            out.append("</tbody></table>")
            continue
        if not line.strip():
            flush_p()
            close_list()
            i += 1
            continue
        if line.startswith("# "):
            flush_p()
            close_list()
            i += 1
            continue
        if line.startswith("## "):
            flush_p()
            close_list()
            out.append(f"<h2>{inline(line[3:])}</h2>")
            i += 1
            continue
        if line.startswith("### "):
            flush_p()
            close_list()
            out.append(f"<h3>{inline(line[4:])}</h3>")
            i += 1
            continue
        m = re.match(r"^(\d+)\. (.*)", line)
        if m or line.startswith("- "):
            flush_p()
            tag = "ol" if m else "ul"
            if list_tag != tag:
                close_list()
                out.append(f"<{tag}>")
                list_tag = tag
            item = m.group(2) if m else line[2:]
            out.append(f"<li>{inline(item)}</li>")
            i += 1
            continue
        paragraph.append(line.strip())
        i += 1
    flush_p()
    close_list()
    return title, "\n".join(out)


def html_doc(title, body):
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>{html.escape(title)}</title>
<style>{CSS}</style>
</head>
<body>
<section class="cover">
  <div class="brand">{LOGO}<div class="word">influzer<span>.ai</span></div></div>
  <div>
    <div class="kicker">AI Business Assessment · Sample</div>
    <h1>{html.escape(title.replace("Influzer AI Business Assessment — ", ""))}</h1>
    <p class="lede">A synthetic profile, not a customer. Prices that were not on a fetched vendor page are not stated. This file is the shareable copy of the markdown source.</p>
  </div>
  <p class="meta">Influzer.ai · 18 Dec 2026 · Evidence fetched the same day · Not a quotation and not a promise of savings</p>
</section>
<div class="banner"><strong>Sample data.</strong> The business, the hours, and the rates were written for this review. Provider claims below are limited to pages fetched on 18 Dec 2026.</div>
{body}
</body>
</html>
"""


def docx(title, md, dest):
    paragraphs = []
    for block in re.split(r"\n\s*\n", md):
        text = re.sub(r"[#*`>|]", "", block)
        text = re.sub(r"\s+", " ", text).strip()
        if text:
            paragraphs.append(text)
    body = "".join(
        "<w:p><w:r><w:t xml:space=\"preserve\">"
        + html.escape(p)[:4000]
        + "</w:t></w:r></w:p>"
        for p in paragraphs
    )
    document = f"""<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:body>
<w:p><w:r><w:rPr><w:b/><w:sz w:val="32"/></w:rPr><w:t>influzer.ai</w:t></w:r></w:p>
<w:p><w:r><w:rPr><w:b/><w:sz w:val="40"/></w:rPr><w:t>{html.escape(title)}</w:t></w:r></w:p>
{body}
<w:sectPr><w:pgSz w:w="11906" w:h="16838"/></w:sectPr>
</w:body></w:document>"""
    content_types = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>"""
    rels = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>"""
    dest.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(dest, "w", zipfile.ZIP_DEFLATED) as zf:
        zf.writestr("[Content_Types].xml", content_types)
        zf.writestr("_rels/.rels", rels)
        zf.writestr("word/document.xml", document)


def render(src, out_dir):
    md = Path(src).read_text()
    title, body = markdown_to_body(md)
    out = Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)
    stem = Path(src).stem
    html_path = out / f"{stem}.html"
    pdf_path = out / f"{stem}.pdf"
    docx_path = out / f"{stem}.docx"
    html_path.write_text(html_doc(title, body))
    docx(title, md, docx_path)
    try:
        subprocess.run(
            [
                CHROME,
                "--headless=new",
                "--disable-gpu",
                "--no-sandbox",
                "--disable-dev-shm-usage",
                "--no-first-run",
                "--user-data-dir=/tmp/influzer-assessment-pdf",
                "--no-pdf-header-footer",
                "--timeout=20000",
                f"--print-to-pdf={pdf_path.resolve()}",
                html_path.resolve().as_uri(),
            ],
            timeout=25,
        )
    except subprocess.TimeoutExpired:
        if not pdf_path.exists() or pdf_path.stat().st_size < 10000:
            raise
    if not pdf_path.exists() or pdf_path.stat().st_size < 10000:
        raise SystemExit(f"PDF missing for {stem}")
    print(pdf_path)
    print(docx_path)


def print_html(html_path):
    html_path = Path(html_path).resolve()
    pdf_path = html_path.with_suffix(".pdf")
    try:
        subprocess.run(
            [
                CHROME,
                "--headless=new",
                "--disable-gpu",
                "--no-sandbox",
                "--disable-dev-shm-usage",
                "--no-first-run",
                "--user-data-dir=/tmp/influzer-assessment-pdf",
                "--no-pdf-header-footer",
                "--timeout=20000",
                f"--print-to-pdf={pdf_path}",
                html_path.as_uri(),
            ],
            timeout=25,
        )
    except subprocess.TimeoutExpired:
        if not pdf_path.exists() or pdf_path.stat().st_size < 10000:
            raise
    if not pdf_path.exists() or pdf_path.stat().st_size < 10000:
        raise SystemExit(f"PDF missing for {html_path.name}")
    print(pdf_path)


if __name__ == "__main__":
    if sys.argv[1].endswith(".html"):
        print_html(sys.argv[1])
    else:
        render(sys.argv[1], sys.argv[2])
