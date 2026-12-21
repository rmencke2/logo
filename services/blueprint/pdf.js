'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const PRINT_TIMEOUT_MS = 25000;

const CHROME_CANDIDATES = Object.freeze([
  'google-chrome',
  'google-chrome-stable',
  'chromium',
  'chromium-browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
]);

// CHROME_PATH wins when it is set. Bare names are looked up on PATH.
function chromeBinary(candidates = [process.env.CHROME_PATH, ...CHROME_CANDIDATES].filter(Boolean)) {
  return candidates.find((candidate) => (path.isAbsolute(candidate)
    ? fs.existsSync(candidate)
    : !spawnSync(candidate, ['--version']).error)) || null;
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
  if (!binary) return { written: false, reason: 'Chrome or Chromium is not installed' };
  if (fs.existsSync(pdfPath)) fs.unlinkSync(pdfPath);
  const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'influzer-blueprint-pdf-'));
  const printed = spawnSync(binary, [
    '--headless=new', '--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage', '--no-first-run',
    `--user-data-dir=${profileDir}`, '--no-pdf-header-footer',
    `--print-to-pdf=${pdfPath}`,
    `file://${path.resolve(htmlPath)}`,
  ], { timeout: PRINT_TIMEOUT_MS, killSignal: 'SIGKILL' });
  const rewrite = fs.existsSync(pdfPath) ? rewritePdfFileUrls(pdfPath, path.dirname(path.resolve(htmlPath))) : { rewritten: 0 };
  if (fs.existsSync(pdfPath) && fs.statSync(pdfPath).size >= 8000) {
    return { written: true, chrome_status: printed.status, rewritten_file_urls: rewrite.rewritten };
  }
  return { written: false, reason: printed.error ? printed.error.message : `chrome status ${printed.status}` };
}

module.exports = { chromeBinary, writeCustomerPdf, rewritePdfFileUrls, relativeFromFileUrl };
