'use strict';

// Screenshots of the $49 AI Business Blueprint journey, desktop and mobile, for review before launch.
// Runs entirely on this machine: a throwaway SQLite file, the real routes and views on 127.0.0.1, the simulated payment,
// a recording stand-in for mail, and no AI model. Fictional business and example.test address only.
// Needs a local Chrome (headless Chrome cannot start inside the Claude Code sandbox, so run this in your own terminal):
//   npm ci
//   CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" node scripts/capture-business-blueprint-screens.js [out-dir]
const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const express = require('express');
const puppeteer = require('puppeteer-core');
const harness = require('./testing/business-beta-harness');
const { applyBusinessBetaSchema } = require('../services/businessBeta/db');
const { registerBlueprintRoutes } = require('../services/businessBeta/blueprint/routes');
const { registerBusinessBeta } = require('../services/businessBeta/routes');
const { registerBusinessAssessmentAdmin } = require('../services/businessBeta/admin');
const doc = require('../services/businessBeta/blueprint/document');

const out = path.resolve(process.argv[2] || path.join(os.tmpdir(), `blueprint-screens-${Date.now()}`));
const chrome = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const ENV = { BUSINESS_BETA: '1', BUSINESS_BLUEPRINT: '1', BUSINESS_BLUEPRINT_SIMULATED_PAYMENTS: '1', COMMERCIAL_WEBHOOK_SECRET: `whsec_local_${crypto.randomBytes(8).toString('hex')}`, BUSINESS_BETA_MAX_OPEN: '5' };
const ANSWERS = { company_name: 'Fictional Harbor Lane Goods', business: 'Sells homewares online from one warehouse', customers: 'Households in the EU', industry: 'ecommerce', people: '12', region: 'EU', goals: 'Answer order questions faster without hiring', technical: 'ops', w1_type: 'order-status', w1_description: 'Answering where-is-my-order emails', w1_example: 'On Monday 40 emails asked about delayed parcels; two people copied tracking links from Shopify into replies for most of the morning.', w1_frequency: 'daily', w1_people: '3', w1_hours: '10', w1_hours_basis: 'total', w1_hourly_cost: '28', budget: '300', email: 'owner.harbor@example.test' };

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const db = await harness.openTestDatabase(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'bp-screens-')), 'screens.db'));
  await applyBusinessBetaSchema(db);
  const view = harness.viewEngine();
  const app = express();
  app.engine('ejs', view.engine); app.set('view engine', 'ejs'); app.set('views', path.join(__dirname, '..', 'views'));
  const kept = new Map();
  app.use((req, res, next) => { const sid = /(?:^|;\s*)sid=([a-f0-9]{32})/.exec(req.headers.cookie || '')?.[1]; const id = sid && kept.has(sid) ? sid : crypto.randomBytes(16).toString('hex'); if (!kept.has(id)) kept.set(id, {}); req.session = kept.get(id); res.setHeader('Set-Cookie', `sid=${id}; HttpOnly; SameSite=Lax; Path=/`); next(); });
  app.use(express.static(path.join(__dirname, '..', 'public')));
  app.use((req, res, next) => (req.path === '/business-assessment' ? next() : express.urlencoded({ extended: true })(req, res, next)));
  const mailer = { isEmailConfigured: () => true, getFromAddress: () => 'alerts@example.test', deliverEmail: async () => {} };
  registerBlueprintRoutes(app, { env: ENV, databaseFor: async () => db, limiter: (req, res, next) => next(), mailer });
  registerBusinessBeta(app, { env: ENV, getDb: async () => db, limiter: (req, res, next) => next(), notify: async () => ({ sent: true }) });
  registerBusinessAssessmentAdmin(app, { env: ENV, getDb: async () => db, currentUser: async () => ({ id: 1, is_admin: 1 }), mailConfigured: () => true, mailer });
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;

  const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--no-first-run', '--no-default-browser-check'] });
  const shots = [];
  for (const [device, viewport] of [['desktop', { width: 1280, height: 900 }], ['mobile', { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }]]) {
    const page = await browser.newPage();
    await page.setViewport(viewport);
    // Only this local server; anything else (web fonts) is refused, so the screenshots use fallback fonts.
    await page.setRequestInterception(true);
    page.on('request', (request) => (request.url().startsWith(base) ? request.continue() : request.abort()));
    const shot = async (name) => { const file = path.join(out, `${device}-${name}.png`); await page.screenshot({ path: file, fullPage: true }); shots.push(file); };
    await page.goto(`${base}/business-assessment`); await shot('01-offer-and-price');
    for (let step = 1; step <= 3; step += 1) {
      for (const [name, value] of Object.entries(ANSWERS)) {
        const el = await page.$(`[name="${name}"]`);
        if (!el || !(await el.isVisible())) continue;
        const tag = await el.evaluate((node) => node.tagName);
        if (tag === 'SELECT') await page.select(`[name="${name}"]`, value); else { await el.click({ clickCount: 3 }); await el.type(value); }
      }
      await shot(`0${step + 1}-questionnaire-step-${step}`);
      await page.click('[data-next]');
    }
    await page.type('[name="email"]', ANSWERS.email); await shot('05-questionnaire-step-4');
    await Promise.all([page.waitForNavigation(), page.click('[data-bp-submit]')]); await shot('06-review-and-free-preview');
    await Promise.all([page.waitForNavigation(), page.click('button[value="buy"]')]); await shot('07-simulated-checkout');
    await Promise.all([page.waitForNavigation(), page.click('button[value="pay"]')]); await shot('08-order-paid');
    const ref = /order\/(BA-[0-9A-F]{8})/.exec(page.url())[1];
    await page.goto(`${base}/admin/assessments`); await shot('09-founder-queue');
    await page.goto(`${base}/admin/assessments/${ref}`); await shot('10-founder-order-and-engine-draft');
    await Promise.all([page.waitForNavigation(), page.click('button[value="accept"]')]); await shot('11-founder-editor');
    // Fill every section as the founder would, save, approve.
    await page.$$eval('textarea', (areas) => areas.forEach((area) => { area.value = area.value.replace(/\[\[FOUNDER:[^\]]*\]\]/g, 'Example founder text for these screenshots.'); }));
    await Promise.all([page.waitForNavigation(), page.click('button[value="save"]')]);
    await Promise.all([page.waitForNavigation(), page.click('button[value="approve"]')]); await shot('12-founder-ready-to-send');
    await Promise.all([page.waitForNavigation(), page.click('button[value="sent"]')]);
    await page.goto(`${base}/business-assessment/order/${ref}`); await shot('13-customer-download');
    await page.close();
  }
  await browser.close();
  server.close();
  console.log(`${shots.length} screenshots in ${out}\n${shots.map((file) => `  ${path.basename(file)}`).join('\n')}\nCheck: ${doc.SECTIONS.length} Blueprint sections, price before the first question, no Blueprint visible before approval and sending.`);
})().catch((error) => { console.error(error.message); process.exit(1); });
