'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sponsor-audience-'));
process.env.DB_PATH = path.join(dir, 'test.db');

const ejs = require('ejs');
const { getDatabase } = require('../database');
const { getHumanTrafficStats } = require('../services/mcpListingTrafficService');
const audience = require('../services/sponsorAudience');
const { getPromoteOffer, getSponsorMediaKit, LIMITS } = require('../services/mcpPromoteService');

const CHROME = 'Mozilla/5.0 (Macintosh) AppleWebKit/537.36 Chrome/140.0 Safari/537.36';
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

async function main() {
  const db = await getDatabase();
  const run = (sql, params = []) => new Promise((resolve, reject) => { db.db.run(sql, params, (err) => (err ? reject(err) : resolve())); });
  await run('CREATE TABLE IF NOT EXISTS page_views (id INTEGER PRIMARY KEY, page TEXT, ip_address TEXT, user_agent TEXT, created_at DATETIME)');
  const start = Date.now();
  const view = (page, ip, agent, ago) => run(
    'INSERT INTO page_views (page, ip_address, user_agent, created_at) VALUES (?, ?, ?, ?)',
    [page, ip, agent, new Date(start - ago).toISOString().replace('T', ' ').slice(0, 19)],
  );

  // Before the first count, the figures of the file are shown with the date of the file.
  const file = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'mcp-sponsor-media-kit.json'), 'utf8'));
  assert.equal(getSponsorMediaKit().as_of, file.as_of);
  assert.deepEqual(getSponsorMediaKit().audience, file.audience);
  await assert.rejects(audience.refreshIfDue(), /without visitors/, 'an empty table never becomes a public zero');
  assert.equal(getSponsorMediaKit().as_of, file.as_of);

  // Days 0 to 6 have 2 visitors each, day 3 has one more. One of them comes every day.
  for (let day = 0; day < 7; day += 1) {
    await view('/', '1.1.1.1', CHROME, day * DAY + 5 * HOUR);
    await view('/mcp', `2.2.2.${day}`, CHROME, day * DAY + 6 * HOUR);
  }
  await view('/mcp', '3.3.3.3', CHROME, 3 * DAY + 7 * HOUR);
  await view('/', '4.4.4.4', CHROME, 10 * DAY); // only in the 30 days
  await view('/', '5.5.5.5', CHROME, 40 * DAY); // too old
  // Not people, or not pages.
  await view('/', '6.6.6.1', 'Googlebot/2.1', HOUR);
  await view('/', '6.6.6.2', `${CHROME} (compatible; GPTBot/1.0)`, HOUR);
  await view('/', '6.6.6.3', '', HOUR);
  await view('/', '6.6.6.4', null, HOUR);
  await view('/', '6.6.6.5', 'curl/8.0', HOUR);
  await view('/api/v1/mcp', '7.7.7.1', CHROME, HOUR);
  await view('/admin/sponsors', '7.7.7.2', CHROME, HOUR);
  for (const page of ['/footer.html', '/llms.txt', '/sitemap-mcp.xml', '/mcp/github.md', '/wp-login.php', '/.env']) await view(page, '7.7.7.3', CHROME, HOUR);

  assert.deepEqual(await getHumanTrafficStats(), {
    visitors_7d: 9, views_7d: 15, visitors_30d: 10, views_30d: 16,
    visitors_by_day: [2, 2, 2, 3, 2, 2, 2],
    bot_share_7d_pct: 25, // 5 of 20
  });

  assert.equal(await audience.refreshIfDue({ now: start }), true);
  const kit = getSponsorMediaKit();
  assert.equal(kit.as_of, new Date(start).toISOString().slice(0, 10));
  assert.deepEqual(kit.audience, {
    human_uv_7d: 9, human_pv_7d: 15, human_uv_30d: 10, human_pv_30d: 16,
    typical_human_uv_per_day: '2–3', bot_share_raw_7d_pct: 25, note: file.audience.note,
  });
  assert.deepEqual(Object.keys(kit.audience).sort(), Object.keys(file.audience).sort(), 'the public API keeps its fields');

  // Once a day, and a failure keeps the last good figures with their own date.
  assert.equal(await audience.refreshIfDue({ now: start + DAY - 1, count: () => assert.fail('counted too early') }), false);
  await assert.rejects(audience.refreshIfDue({ now: start + 2 * DAY, count: async () => { throw new Error('database busy'); } }), /busy/);
  const gap = { visitors_7d: 9, views_7d: 15, visitors_by_day: [0, 2, 2, 3, 2, 2, 2] };
  await assert.rejects(audience.refreshIfDue({ now: start + 2 * DAY, count: async () => gap }), /without visitors/, 'a day that was not recorded is not published');
  assert.deepEqual(getSponsorMediaKit().audience, kit.audience);
  assert.equal(getSponsorMediaKit().as_of, kit.as_of);

  // The page shows them.
  const offer = getPromoteOffer(Date.now(), { includeMediaKit: true });
  const html = await ejs.renderFile(path.join(__dirname, '..', 'views', 'mcp-promote.ejs'), {
    pageTitle: 't', metaDescription: 'd', canonicalUrl: 'https://www.influzer.ai/mcp/promote', offer, mediaKit: offer.media_kit, prospects: offer.prospects,
    sponsorRail: { items: [], filled: [], open: [] }, paid: false, canceled: false, presetSlug: '', presetServer: null, limits: LIMITS,
    assetVersion: '1', cspNonce: 'n', navPath: '/mcp/promote', user: null,
  });
  assert.match(html, new RegExp(`Numbers as of <b>${kit.as_of}</b>`));
  assert.match(html, /<b>2–3<\/b>/);

  // A restart shows the stored count at once.
  delete require.cache[require.resolve('../services/sponsorAudience')];
  const restarted = require('../services/sponsorAudience');
  assert.equal(restarted.getSponsorAudience(), null);
  await restarted.loadStored();
  assert.deepEqual(restarted.getSponsorAudience(), audience.getSponsorAudience());
  assert.equal(await restarted.refreshIfDue({ now: start + HOUR }), false);

  console.log('sponsor audience tests passed');
  await new Promise((resolve) => { db.db.close(resolve); });
}

main().then(() => 0, (err) => { console.error(err); return 1; }).then((code) => {
  fs.rmSync(dir, { recursive: true, force: true });
  process.exit(code);
});
