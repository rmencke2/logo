'use strict';

// A small PDF writer for the Blueprint, with no dependency: the standard Helvetica fonts (no embedding), US Letter pages,
// wrapped paragraphs, bullets, simple tables with ruled rows, clickable links, a heading kept with its first lines, and a
// footer with the reference and "page n of N". Input is the text of one approved version (document.toText()).
// Characters outside the WinAnsi set are replaced, so nothing breaks the file.

/* Helvetica and Helvetica-Bold advance widths (1/1000 em), characters 32 to 126, from the standard AFM metrics. */
const W = {
  F1: [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584],
  F2: [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584],
};
const WIN = { '€': 0x80, '‚': 0x82, '„': 0x84, '…': 0x85, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95, '–': 0x96, '—': 0x97, '™': 0x99 };
const PAGE = { w: 612, h: 792, margin: 56, top: 736, bottom: 64 };

function bytes(text) {
  const out = [];
  for (const ch of String(text)) {
    const code = ch.codePointAt(0);
    if (code >= 32 && code <= 126) out.push(code);
    else if (WIN[ch]) out.push(WIN[ch]);
    else if (code >= 0xa0 && code <= 0xff) out.push(code);
    else if (ch === '\t') out.push(32);
    else out.push(63); // ?
  }
  return out;
}
const width = (text, font, size) => bytes(text).reduce((sum, b) => sum + (b >= 32 && b <= 126 ? W[font][b - 32] : 556), 0) * size / 1000;
const hex = (text) => `<${bytes(text).map((b) => b.toString(16).padStart(2, '0')).join('')}>`;

function wrap(text, font, size, max) {
  const lines = [];
  for (const para of String(text).split('\n')) {
    let line = '';
    for (const word of para.split(/ +/)) {
      const next = line ? `${line} ${word}` : word;
      if (width(next, font, size) <= max) { line = next; continue; }
      if (line) lines.push(line);
      line = word;
      while (width(line, font, size) > max) { // a word longer than the line, such as a URL
        let cut = line.length - 1;
        while (cut > 1 && width(line.slice(0, cut), font, size) > max) cut -= 1;
        lines.push(line.slice(0, cut)); line = line.slice(cut);
      }
    }
    lines.push(line);
  }
  return lines;
}

function layout(text, { reference = '', title = 'AI Business Blueprint' } = {}) {
  const pages = [];
  let ops; let links; let y;
  const newPage = () => { ops = []; links = []; pages.push({ ops, links }); y = PAGE.top; };
  newPage();
  const room = (need) => { if (y - need < PAGE.bottom) newPage(); };
  const draw = (str, x, font, size) => { ops.push(`BT /${font} ${size} Tf ${x.toFixed(2)} ${y.toFixed(2)} Td ${hex(str)} Tj ET`); const url = /https?:\/\/[^\s)]+/.exec(str); if (url) links.push([x, y - 2, Math.min(width(str, font, size), PAGE.w - PAGE.margin - x), size + 3, url[0]]); };
  const para = (str, { font = 'F1', size = 10, indent = 0, gap = 4, lead = 1.35 } = {}) => {
    const lines = wrap(str, font, size, PAGE.w - 2 * PAGE.margin - indent);
    lines.forEach((line) => { room(size * lead); y -= size * lead; draw(line, PAGE.margin + indent, font, size); });
    y -= gap;
  };
  const rule = (x1, x2) => ops.push(`0.75 G 0.5 w ${x1.toFixed(2)} ${y.toFixed(2)} m ${x2.toFixed(2)} ${y.toFixed(2)} l S 0 G`);

  const blocks = String(text).replace(/\r\n/g, '\n').split('\n');
  for (let i = 0; i < blocks.length; i += 1) {
    const line = blocks[i];
    if (!line.trim()) { y -= 4; continue; }
    if (line.startsWith('# ')) { para(line.slice(2), { font: 'F2', size: 20, gap: 6 }); continue; }
    if (line.startsWith('## ')) { room(14 * 1.4 + 40); y -= 10; para(line.slice(3), { font: 'F2', size: 14, gap: 2 }); rule(PAGE.margin, PAGE.w - PAGE.margin); y -= 6; continue; }
    if (/^\s*\|/.test(line)) {
      const rows = [];
      while (i < blocks.length && /^\s*\|/.test(blocks[i])) { const cells = blocks[i].trim().replace(/^\||\|$/g, '').split('|').map((cell) => cell.trim()); if (!cells.every((cell) => /^:?-{2,}:?$/.test(cell))) rows.push(cells); i += 1; }
      i -= 1;
      const cols = Math.max(...rows.map((row) => row.length));
      const total = PAGE.w - 2 * PAGE.margin;
      const want = Array.from({ length: cols }, (_, c) => Math.max(...rows.map((row) => width(row[c] || '', 'F1', 9))) + 8);
      const sum = want.reduce((a, b) => a + b, 0);
      const colW = want.map((w) => Math.max(50, sum <= total ? w * total / sum : Math.min(w, total * 0.6)));
      const scale = total / colW.reduce((a, b) => a + b, 0); colW.forEach((w, c) => { colW[c] = w * scale; });
      rows.forEach((row, r) => {
        const font = r === 0 ? 'F2' : 'F1';
        const cellLines = colW.map((w, c) => wrap(row[c] || '', font, 9, w - 8));
        const height = Math.max(...cellLines.map((lines) => lines.length)) * 12 + 6;
        room(height);
        const top = y;
        cellLines.forEach((lines, c) => { const x = PAGE.margin + colW.slice(0, c).reduce((a, b) => a + b, 0) + 4; y = top; lines.forEach((cellLine) => { y -= 12; draw(cellLine, x, font, 9); }); });
        y = top - height; rule(PAGE.margin, PAGE.w - PAGE.margin);
      });
      y -= 6;
      continue;
    }
    const bullet = /^(\s*)[-•] (.*)$/.exec(line);
    if (bullet) { room(13.5); para(`• ${bullet[2]}`, { indent: 12, gap: 1 }); continue; }
    const numbered = /^(\d+)\. (.*)$/.exec(line);
    if (numbered && i > 0 && /^## /.test(blocks.slice(0, i).reverse().find((b) => /^## /.test(b)) || '')) { para(line, { font: 'F2', size: 11, gap: 2 }); continue; }
    para(line, { gap: 2 });
  }
  return pages.map((page, index) => ({ ...page, footer: `${title} · ${reference} · page ${index + 1} of ${pages.length}` }));
}

// Returns a Buffer holding a valid PDF 1.4 file.
function renderPdf(text, { reference = '', title = 'AI Business Blueprint', created = new Date() } = {}) {
  const pages = layout(text, { reference, title });
  const objects = [];
  const add = (body) => { objects.push(body); return objects.length; };
  const catalog = add(null); const pagesId = add(null);
  const f1 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  const f2 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  const kids = [];
  for (const page of pages) {
    const footer = `BT /F1 8 Tf ${PAGE.margin} 36 Td 0.4 g ${hex(page.footer)} Tj ET 0 g`;
    const stream = [...page.ops, footer].join('\n');
    const content = add(`<< /Length ${Buffer.byteLength(stream, 'latin1')} >>\nstream\n${stream}\nendstream`);
    const annots = page.links.map(([x, y, w, h, url]) => add(`<< /Type /Annot /Subtype /Link /Rect [${x.toFixed(2)} ${y.toFixed(2)} ${(x + w).toFixed(2)} ${(y + h).toFixed(2)}] /Border [0 0 0] /A << /S /URI /URI ${hex(url)} >> >>`));
    kids.push(add(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${PAGE.w} ${PAGE.h}] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >> >> /Contents ${content} 0 R${annots.length ? ` /Annots [${annots.map((id) => `${id} 0 R`).join(' ')}]` : ''} >>`));
  }
  objects[catalog - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
  objects[pagesId - 1] = `<< /Type /Pages /Kids [${kids.map((id) => `${id} 0 R`).join(' ')}] /Count ${kids.length} >>`;
  const stamp = created.toISOString().replace(/[-:T]/g, '').slice(0, 14);
  const info = add(`<< /Title ${hex(`${title} ${reference}`)} /Producer (Influzer) /CreationDate (D:${stamp}Z) >>`);
  let out = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n';
  const offsets = [];
  objects.forEach((body, index) => { offsets.push(Buffer.byteLength(out, 'latin1')); out += `${index + 1} 0 obj\n${body}\nendobj\n`; });
  const xref = Buffer.byteLength(out, 'latin1');
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`;
  out += `trailer\n<< /Size ${objects.length + 1} /Root ${catalog} 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, 'latin1');
}

// Reads back the text of a PDF made by renderPdf: for checks that the PDF says exactly what the approved version says.
function extractText(buffer) {
  const text = buffer.toString('latin1');
  const pages = [];
  for (const [, stream] of text.matchAll(/stream\n([\s\S]*?)\nendstream/g)) {
    const parts = [...stream.matchAll(/<([0-9a-f]*)> Tj/g)].map(([, h]) => Buffer.from(h, 'hex').toString('latin1'));
    if (parts.length) pages.push(parts.join('\n'));
  }
  return pages;
}

module.exports = { renderPdf, extractText, layout, wrap, width };
