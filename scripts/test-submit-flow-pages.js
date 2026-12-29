'use strict';

/**
 * Uses the new submit flow in Chrome, at 390 and 1280 pixels, with the site's real security policy.
 * All servers, packages and mails are local stand-ins (see test-submit-flow.js).
 *   node scripts/test-submit-flow-pages.js [folder for screenshots] [folder with web fonts]
 * CHROME_PATH chooses another browser.
 */

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const helmet = require('helmet');
const puppeteer = require('puppeteer-core');

const CHROME = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
if (!fs.existsSync(CHROME)) { process.stdout.write('submit flow pages: SKIPPED, no Chrome here\n'); process.exit(0); }

process.env.WEBMCP_CHROME_PATH = CHROME; // the scanner's own setting, read when it loads
const [out, fonts] = process.argv.slice(2);
const { startRemote, startApp, report, files, mails, KEY } = require('./test-submit-flow');
const experiment = require('../services/submitFlow/experiment');
const limits = require('../services/submitFlow/limits');
const { cspNonceMiddleware, cspDirectives } = require('../middleware/cspNonce');
process.env.TURNSTILE_SITE_KEY = 'test-site-key';
const TURNSTILE = "window.turnstile = { render(at, o) { window.__o = o; setTimeout(() => o.callback('token'), 50); return 1; }, reset() { setTimeout(() => window.__o.callback('token'), 50); } };";
const submissions = () => [...files.keys()].filter((name) => name.includes('mcp-submissions')).length;

async function walk(browser, base, device, viewport) {
  const problems = [];
  const context = browser.defaultBrowserContext(); // each visit asks for variant B, so nothing needs to be cleared between the two sizes
  await context.overridePermissions(base, ['clipboard-read', 'clipboard-write', 'clipboard-sanitized-write']);
  const page = await context.newPage();
  await page.setUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36');
  await page.setViewport(viewport);
  await page.setRequestInterception(true);
  page.on('request', (request) => {
    const url = request.url();
    if (url.startsWith(base) || url.startsWith('data:')) return request.continue();
    if (url.startsWith('https://challenges.cloudflare.com/')) return request.respond({ contentType: 'text/javascript', body: TURNSTILE });
    if (url.startsWith('https://fonts.') && fonts) {
      const css = url.includes('googleapis');
      const file = path.join(fonts, css ? 'fonts.css' : path.basename(new URL(url).pathname));
      if (fs.existsSync(file)) return request.respond({ contentType: css ? 'text/css' : 'font/woff2', headers: { 'access-control-allow-origin': '*' }, body: fs.readFileSync(file) });
    }
    if (!/^https:\/\/fonts\./.test(url)) problems.push(`asks ${url}`);
    return request.abort();
  });
  page.on('pageerror', (err) => problems.push(err.message));
  page.on('console', (message) => { if (['error', 'warn'].includes(message.type()) && !/Failed to load resource|ERR_FAILED|preload/.test(message.text())) problems.push(message.text()); });
  // The wait of 15 seconds and the pause between two scan questions are shorter here.
  await page.evaluateOnNewDocument(() => { const real = window.setTimeout; window.setTimeout = (fn, ms, ...rest) => real(fn, ms === 15000 ? 400 : ms === 2500 ? 200 : ms === 2000 ? 100 : ms, ...rest); });

  const shot = async (name) => { if (out) await page.screenshot({ path: path.join(out, `${name}-${device}.png`), fullPage: true }); };
  /** Nothing wider than the screen, targets of at least 44 pixels, a name for every field, one main button. */
  const inspect = async (name) => {
    const found = await page.evaluate(() => {
      const seen = (node) => node.checkVisibility() && !node.closest('.trap') && !node.classList.contains('skip');
      const bad = [];
      if (document.documentElement.scrollWidth > window.innerWidth) bad.push(`wider than the screen: ${document.documentElement.scrollWidth}`);
      for (const node of document.querySelectorAll('main button, main a, main select, main input, main textarea, header a')) {
        if (!seen(node) || (node.tagName === 'A' && node.closest('p')) || (node.tagName === 'A' && !node.className && node.closest('.card'))) continue;
        const box = (node.closest('label.choice') || node).getBoundingClientRect();
        if (box.height < 43.5) bad.push(`${node.tagName} ${node.name || node.textContent} is ${box.height} high`);
        if (/INPUT|SELECT|TEXTAREA/.test(node.tagName) && !node.labels?.length) bad.push(`no label: ${node.name}`);
      }
      const main = [...document.querySelectorAll('main .button--primary')].filter(seen);
      if (main.length > 1) bad.push(`main buttons: ${main.map((node) => node.textContent)}`);
      for (const node of document.querySelectorAll('main *')) if ([...node.childNodes].some((child) => child.nodeType === 3 && child.textContent.trim()) && seen(node) && parseFloat(getComputedStyle(node).fontSize) < (node.classList.contains('tag') ? 12 : 13)) bad.push(`small text: ${node.textContent}`);
      if ([...document.querySelectorAll('h1')].filter(seen).length !== 1) bad.push('not one heading');
      return bad;
    });
    assert.deepEqual(found, [], `${device} ${name}`);
  };
  const look = async (name) => { await inspect(name); await shot(name); };
  const text = (selector = '#screen') => page.$eval(selector, (node) => node.innerText);
  const waitText = (words) => page.waitForFunction((t) => document.querySelector('main').innerText.includes(t), { timeout: 8000 }, words).catch(async () => { throw new Error(`${device}: "${words}" did not appear. Page: ${await text('main')}`); });
  const press = async (label) => {
    const handle = await page.evaluateHandle((t) => [...document.querySelectorAll('main button, main a')].find((node) => node.checkVisibility() && node.textContent === t), label);
    assert.ok(handle.asElement(), `${device}: no button "${label}"`);
    await handle.asElement().evaluate((node) => node.scrollIntoView({ block: 'center' }));
    await handle.asElement().click();
  };
  const fill = async (name, value) => { const node = await page.$(`#screen [name="${name}"]`); if (await node.evaluate((n) => n.tagName === 'SELECT')) await node.select(value); else { await node.evaluate((n) => { n.value = ''; }); await node.type(value); } };
  const open = async (url = '/mcp/submit?submit_variant=b') => { limits.reset(); await page.goto('about:blank'); await page.goto(base + url, { waitUntil: 'load' }); await page.evaluate(() => document.fonts.ready.then(() => 1)); };
  const check = async (value, expected) => { await open(); await page.type('#input', value); await page.keyboard.press('Enter'); await waitText(expected); };

  // Step 1, its error, and waiting
  await open();
  await look('01-start');
  await page.click('#checkButton');
  await waitText('Paste a URL, a repo, a package or a command first.');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'input');
  await look('01-start-error');
  await page.type('#input', 'https://slow.test/mcp');
  await page.keyboard.press('Enter');
  await waitText('Fill it in myself');
  assert.equal(await page.$eval('#checkButton', (node) => node.disabled), true);
  await look('01-checking');
  await press('Fill it in myself');
  await waitText('Fill it in yourself');
  await look('06-by-hand');

  // Remote server that answers: submit, errors, double click, step 3
  await check('https://open.test/mcp', 'It works. We read 2 tools.');
  assert.match(await text(), /<img src=x onerror=alert\(1\)>/);
  assert.equal(await page.$('#screen img'), null, 'text of others stays text');
  assert.equal(await page.$eval('[name=newsletter]', (node) => node.checked), false);
  assert.equal(await page.evaluate(() => document.activeElement.tagName), 'H1', 'a screen reader starts at the new heading');
  await look('02-remote-no-login');
  // Back and forward keep what was typed
  await fill('name', 'Typed name');
  await page.goBack();
  await waitText('Add your server or website');
  assert.equal(await page.$eval('#input', (node) => node.value), 'https://open.test/mcp');
  await page.goForward();
  await waitText('It works. We read 2 tools.');
  assert.equal(await page.$eval('[name=name]', (node) => node.value), 'Typed name');
  await fill('name', 'Notes MCP');
  await press('Submit listing');
  await waitText('Write an email address');
  assert.equal(await page.$eval('[name=name]', (node) => node.value), 'Notes MCP', 'typed values stay');
  await look('02-remote-no-login-errors');
  await fill('email', 'owner@example.com');
  await fill('category', 'Files & Docs');
  const before = submissions();
  await page.evaluate(() => { const button = [...document.querySelectorAll('button')].find((node) => node.textContent === 'Submit listing'); button.click(); button.click(); });
  await waitText('Got it. It is in review.');
  assert.equal(submissions(), before + 1);
  await look('07-done');
  await press('Copy badge');
  await waitText('Copied');
  await press('Add another');
  await waitText('Add your server or website');

  // Login: pasted list, a wrong key, the right key
  await check('https://login.test/mcp', 'How should we see the tools?');
  assert.match(await text(), /Login needed, not tested/);
  await look('03-remote-needs-login');
  await fill('tools', 'search_notes: Find notes by text');
  assert.match(await text(), /Tool list from owner/);
  await fill('name', 'My own name');
  await fill('key', 'a-wrong-key-1');
  await press('Check once');
  await waitText('did not accept this key');
  await inspect('03-key-refused');
  await fill('key', KEY);
  await press('Check once');
  await waitText('It works. We read 1 tool.');
  assert.equal(await page.$eval('[name=name]', (node) => node.value), 'My own name');
  assert.ok(!(await page.content()).includes(KEY));

  // Local server, several servers in one mcp.json, repository
  await check('npx -y @new/notes-mcp', 'This one runs on your user');
  await look('04-local-server');
  await check('{"mcpServers":{"notes":{"command":"npx","args":["-y","@new/notes-mcp"]},"open":{"url":"https://open.test/mcp"}}}', 'We found 2 servers');
  await look('04-choose-from-config');
  await press('Continue');
  await waitText('This one runs on your user');
  await check('https://github.com/new/notes', 'We filled this in from your code');
  assert.match(await text(), /From source code/);
  await look('05-github-repo');
  await check('https://github.com/new/many', 'We found 2 servers');
  await look('05-choose-server');

  // Already listed, a suggestion
  await check('https://listed.test/mcp', 'This one is already listed');
  await look('06-already-listed');
  await press('Suggest a change');
  await fill('topic', 'address');
  await fill('note', 'The address moved to a new host');
  await look('06-suggest-a-change');
  await press('Send suggestion');
  await waitText('Thank you');
  await inspect('06-suggested');

  // Website
  await check('https://site.test', 'Does this website have WebMCP tools?');
  await look('06-website');
  await press('Scan my site');
  await waitText('We found 1 tool on your website');
  await look('06-website-scanned');

  // Private address, nothing answers, a draft and its link
  await check('http://localhost:3000/mcp', 'We cannot list a private address');
  await look('06-private-address');
  await check('https://gone.test/mcp', 'Nothing answered at this address');
  await look('06-nothing-answers');
  await fill('name', 'Kept name');
  await page.evaluate(() => { [...document.querySelectorAll('[name=email]')].at(-1).value = 'owner@example.com'; });
  await press('Save and email me a link');
  await waitText('the link is on its way');
  await inspect('06-draft-saved');
  const { hash } = new URL(mails.filter((mail) => mail.name === 'sendSubmitDraftEmail').at(-1).link);
  await open(`/mcp/submit/draft${hash}`);
  await waitText('Welcome back');
  assert.equal(await page.$eval('[name=name]', (node) => node.value), 'Kept name');
  assert.equal(new URL(page.url()).hash, '', 'the secret leaves the address bar');
  await look('06-draft-opened');
  await press('Check it again');
  await waitText('Nothing answered at this address');
  assert.equal(await page.$eval('[name=name]', (node) => node.value), 'Kept name', 'also after another check');
  await open(`/mcp/submit/draft#${'0'.repeat(64)}`);
  await waitText('We could not open this draft');
  await inspect('06-draft-gone');

  // By keyboard only: every control shows its focus
  await open();
  const reached = [];
  for (let i = 0; i < 12; i += 1) {
    await page.keyboard.press('Tab');
    reached.push(await page.evaluate(() => { const node = document.activeElement; const style = getComputedStyle(node.id === 'input' && window.innerWidth > 720 ? node.closest('.paste') : node); return node === document.body ? 'end' : `${node.id || node.textContent.trim()}:${style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) >= 2}`; }));
  }
  assert.ok(reached.includes('input:true') && reached.includes('checkButton:true'), reached.join(', '));
  assert.ok(!reached.some((name) => name.endsWith(':false')), reached.join(', '));
  await page.setViewport({ width: 320, height: 640 });
  await inspect('320 pixels');

  assert.deepEqual(problems, [], `${device}: messages in the browser console`);
  await page.close();
}

/** The scan of a stranger's website: Chrome cannot reach this computer, also when the page asks for it by address or name. */
async function testGuardedBrowser() {
  const { launchBrowser } = require('../services/webmcp/scanner');
  const { startPublicProxy } = require('../services/webmcp/publicProxy');
  let reached = 0;
  const inside = require('node:http').createServer((req, res) => { reached += 1; res.end('inside'); });
  await new Promise((resolve) => { inside.listen(0, resolve); });
  const { port } = inside.address();
  const proxy = await startPublicProxy();
  const guarded = await launchBrowser(null, { proxyPort: proxy.port });
  try {
    for (const address of [`http://127.0.0.1:${port}/`, `http://localhost:${port}/`, `http://[::1]:${port}/`, 'http://169.254.169.254/latest/meta-data/', 'https://10.0.0.1/']) {
      const page = await guarded.newPage();
      const response = await page.goto(address, { timeout: 8000 }).catch(() => null);
      assert.ok(!response || response.status() >= 400, `${address} answered ${response?.status()}`);
    }
    assert.equal(reached, 0);
    assert.equal(await (await fetch(`http://127.0.0.1:${port}/`)).text(), 'inside', 'it was there to be found');
  } finally { await guarded.close(); await proxy.close(); inside.closeAllConnections(); inside.close(); }
}

(async () => {
  if (out) fs.mkdirSync(out, { recursive: true });
  const remote = await startRemote();
  const app = await startApp(remote, (server) => {
    server.use(cspNonceMiddleware);
    server.use(helmet({ contentSecurityPolicy: { directives: { ...cspDirectives, upgradeInsecureRequests: null } } }));
    server.use(express.static(path.join(__dirname, '..', 'public')));
  });
  await experiment.setOn(true, 'test');
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-first-run', '--no-default-browser-check'] });
  try {
    await testGuardedBrowser();
    await walk(browser, app.base, 'desktop', { width: 1280, height: 900 });
    await walk(browser, app.base, 'mobile', { width: 390, height: 844, deviceScaleFactor: 2 });
  } finally { await browser.close(); }
  report('submit flow pages ok');
  process.exit(0);
})().catch((err) => { report(err.stack); process.exit(1); });
