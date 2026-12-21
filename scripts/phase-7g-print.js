'use strict';

// Prints the Phase 7G PDFs with local Chrome or Chromium, then checks them with Poppler.
// Use --check-only to check PDFs that already exist.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { writeCustomerPdf } = require('../services/blueprint/pdf');

const root = path.join(__dirname, '../docs/assessment/phase-7g');
const PACKETS = [['northline-goods-blueprint', 'Northline-Goods'], ['redcedar-freight-blueprint', 'Redcedar-Freight']];
const decode = (text) => text.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const squash = (text) => text.replace(/\s+/g, '');

function check(dir, stem) {
  const failures = [];
  const htmlPath = path.join(dir, `${stem}-blueprint.html`);
  const pdfPath = path.join(dir, `${stem}-blueprint.pdf`);
  const html = fs.readFileSync(htmlPath, 'utf8');
  if (!process.argv.includes('--check-only')) {
    const printed = writeCustomerPdf(htmlPath, pdfPath);
    if (!printed.written) return { failures: [`not printed: ${printed.reason}`] };
  }
  if (!fs.existsSync(pdfPath)) return { failures: ['PDF is missing'] };
  const pages = Number(execFileSync('pdfinfo', [pdfPath], { encoding: 'utf8' }).match(/Pages:\s+(\d+)/)[1]);
  const pageText = Array.from({ length: pages }, (_, index) => execFileSync('pdftotext', ['-raw', '-f', String(index + 1), '-l', String(index + 1), pdfPath, '-'], { encoding: 'utf8' }));
  // Page numbers can land inside a block that spans two pages.
  const text = squash(pageText.map((page) => page.replace(/Page \d+ of \d+/g, '')).join(''));
  pageText.forEach((page, index) => { if (squash(page).length < 40) failures.push(`page ${index + 1} is nearly empty`); });
  const missing = (label, pattern) => {
    for (const [, body] of html.matchAll(pattern)) {
      for (const line of decode(body.replace(/<[^>]+>/g, '')).split('\n')) {
        if (squash(line) && !text.includes(squash(line))) failures.push(`${label} text missing or clipped: ${line.trim().slice(0, 90)}`);
      }
    }
  };
  missing('prompt or example', /<pre>([\s\S]*?)<\/pre>/g);
  missing('workflow', /<li><span class="role">[\s\S]*?<\/span>([\s\S]*?)(?=<ul|<div|<\/li>)/g);
  missing('table', /<td>([\s\S]*?)<\/td>/g);
  missing('heading', /<h[1-4]>([\s\S]*?)<\/h[1-4]>/g);
  missing('evidence', /<blockquote>([\s\S]*?)<\/blockquote>/g);
  for (const [, href] of html.matchAll(/href="([^"#]+)"/g)) {
    if (!/^https?:/.test(href) && !fs.existsSync(path.join(dir, href))) failures.push(`broken link ${href}`);
  }
  if (/\/URI\s*\(file:/.test(fs.readFileSync(pdfPath, 'latin1'))) failures.push('the PDF contains a local file path');
  return { pages, failures };
}

let failed = false;
for (const [folder, stem] of PACKETS) {
  const result = check(path.join(root, folder), stem);
  failed = failed || result.failures.length > 0;
  console.log(`${stem}: ${result.failures.length ? 'FAIL' : 'ok'}${result.pages ? `, ${result.pages} pages` : ''}`);
  result.failures.slice(0, 25).forEach((message) => console.log(`  - ${message}`));
}
process.exit(failed ? 1 : 0);
