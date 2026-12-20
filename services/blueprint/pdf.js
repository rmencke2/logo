'use strict';

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

function chromeBinary() {
  const chrome = spawnSync('google-chrome', ['--version']);
  if (!chrome.error) return 'google-chrome';
  const stable = spawnSync('google-chrome-stable', ['--version']);
  if (!stable.error) return 'google-chrome-stable';
  return null;
}

function relativeFromFileUrl(uri, rootDir) {
  const raw = String(uri || '');
  if (!/^file:/i.test(raw)) return raw;
  let decoded = raw.replace(/^file:\/\//i, '');
  try { decoded = decodeURIComponent(decoded); } catch { /* keep raw path */ }
  const resolved = path.resolve(decoded);
  const root = path.resolve(rootDir);
  if (resolved === root) return path.basename(resolved);
  if (resolved.startsWith(`${root}${path.sep}`)) {
    return path.relative(root, resolved).split(path.sep).join('/');
  }
  return raw;
}

function rewritePdfFileUrls(pdfPath, rootDir) {
  if (!fs.existsSync(pdfPath)) return { rewritten: 0 };
  const original = fs.readFileSync(pdfPath);
  const text = original.toString('latin1');
  let rewritten = 0;
  const next = text.replace(/\/URI\s*\((file:[^)]+)\)/g, (match, uri) => {
    const relative = relativeFromFileUrl(uri, rootDir);
    if (relative === uri || /^file:/i.test(relative)) return match;
    rewritten += 1;
    return `/URI (${relative})`;
  });
  if (rewritten) fs.writeFileSync(pdfPath, Buffer.from(next, 'latin1'));
  return { rewritten };
}

function writeCustomerPdf(htmlPath, pdfPath) {
  const binary = chromeBinary();
  if (!binary) return { written: false, reason: 'google-chrome is not installed' };
  if (fs.existsSync(pdfPath)) fs.unlinkSync(pdfPath);
  const profileDir = fs.mkdtempSync(path.join('/tmp', 'influzer-blueprint-pdf-'));
  const printed = spawnSync('timeout', [
    '25', binary,
    '--headless=new', '--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage', '--no-first-run',
    `--user-data-dir=${profileDir}`, '--no-pdf-header-footer',
    `--print-to-pdf=${pdfPath}`,
    `file://${path.resolve(htmlPath)}`,
  ], { timeout: 30000 });
  const rewrite = fs.existsSync(pdfPath) ? rewritePdfFileUrls(pdfPath, path.dirname(path.resolve(htmlPath))) : { rewritten: 0 };
  if (fs.existsSync(pdfPath) && fs.statSync(pdfPath).size >= 8000) {
    return { written: true, chrome_status: printed.status, rewritten_file_urls: rewrite.rewritten };
  }
  return { written: false, reason: printed.error ? printed.error.message : `chrome status ${printed.status}` };
}

module.exports = { writeCustomerPdf, rewritePdfFileUrls, relativeFromFileUrl };
