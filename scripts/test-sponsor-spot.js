'use strict';

/** The two sponsor slots: from the form to the box on listing pages. No network: Stripe is a stub. */

const assert = require('node:assert/strict');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sponsors-'));
process.env.DB_PATH = path.join(dir, 'test.db');
process.env.MCP_PROMOTE_REQUESTS_PATH = path.join(dir, 'requests.json');
for (const key of ['STRIPE_SECRET_KEY', 'STRIPE_PROMOTE_PRICE_ID', 'STRIPE_PROMOTE_PAYMENT_LINK']) delete process.env[key];

const ejs = require('ejs');
const express = require('express');
const promote = require('../services/mcpPromoteService');
const requests = require('../services/sponsorRequests');
const { registerSponsorAdmin } = require('../services/sponsorAdmin');
const { toolDefinitions, handleToolCall } = require('../services/mcpDiscoveryTools');
const { registerWebmcpRoutes, loadCatalog } = require('../services/webmcpDirectoryService');
const { getTop100McpServers, findMcpServerBySlug } = require('../services/mcpDirectoryService');

const MARK = 'Zzsponsormark';
const root = path.join(__dirname, '..');
const form = (more = {}) => ({ company: 'Example Ltd', email: 'Ads@Example.com', name: `${MARK} One`, line: 'One <b>line</b> about it.', link: 'https://example.com/product', accept_terms: '1', ...more });
const box = (sponsorBox) => ejs.renderFile(path.join(root, 'views/partials/sponsor-box.ejs'), { sponsorBox });
const realFetch = globalThis.fetch;

function testForm() {
  const ok = promote.validatePromoteInput(form());
  assert.deepEqual([ok.email, ok.name, ok.href], ['ads@example.com', `${MARK} One`, 'https://example.com/product']);
  for (const [change, message] of [
    [{ accept_terms: '' }, /Terms/], [{ email: 'nope' }, /email/], [{ email: 'a@b.co\r\nBcc: x@y.zz' }, /email/], [{ company: '' }, /company/i], [{ name: ' ' }, /name/], [{ line: '' }, /line/],
    [{ name: 'x'.repeat(61) }, /60/], [{ line: 'x'.repeat(91) }, /90/], [{ name: 'evil\u202Etxt' }, /hidden/], [{ line: 'a\u200bb' }, /hidden/],
    [{ link: '' }, /link/i], [{ link: 'http://example.com' }, /https/], [{ link: 'javascript:alert(1)' }, /https/], [{ link: 'https://user:pw@example.com' }, /public/],
    [{ link: 'https://localhost/' }, /public/], [{ link: 'https://10.0.0.1/' }, /public/], [{ link: 'https://[::1]/' }, /public/], [{ link: 'https://example.com:8443/' }, /public/], [{ slug: 'no-such-server-here' }, /slug/],
  ]) assert.throws(() => promote.validatePromoteInput(form(change)), (err) => err.status === 400 && message.test(err.message), JSON.stringify(change));
  // A listed server can still send only its slug
  const listed = promote.validatePromoteInput({ email: 'a@example.com', slug: '/mcp/asana', url: 'https://mcp.asana.com/v2/mcp', accept_terms: '1' });
  assert.equal(listed.href, 'https://www.influzer.ai/mcp/asana');
  assert.equal(listed.slug, 'asana');
  // An ad for something else must not put the Sponsored label on a listing
  assert.equal(promote.validatePromoteInput(form({ slug: 'asana' })).slug, '');
  // An ad whose link is a listing gets that listing's label, also when the slug was not sent
  assert.equal(promote.validatePromoteInput(form({ link: 'https://influzer.ai/mcp/asana/' })).slug, 'asana');
  assert.equal(promote.validatePromoteInput(form({ link: 'https://www.influzer.ai/mcp/promote' })).slug, '');
  // A link that browsers would read as another site is shown and opened in full
  for (const link of ['https://www.influzer.ai//evil.example/x', 'https://www.influzer.ai/\\evil.example']) {
    const pin = promote.presentPin(promote.validatePromoteInput(form({ link })));
    assert.equal(new URL(pin.href, 'https://www.influzer.ai').hostname, 'www.influzer.ai');
    assert.match(pin.href, /^https:/);
  }
  assert.equal(promote.presentPin(listed).href, '/mcp/asana');
  assert.equal(promote.presentPin(listed).external, false);
}

/** What a buyer and the owner can do at the same time, with Stripe as a stub. */
async function testPayments() {
  process.env.STRIPE_SECRET_KEY = 'sk_test_stub';
  const sessions = {};
  let made = 0;
  let broken = false;
  let during = () => {};
  globalThis.fetch = async (url, options = {}) => {
    if (options.method !== 'POST') { const session = { ...sessions[url.split('/').pop()] }; during(); return Response.json(session); }
    if (broken) return Response.json({ error: { message: 'down' } }, { status: 500 });
    const wait = Number(options.body.get('expires_at')) * 1000 - Date.now();
    assert.ok(wait > 30 * 60 * 1000 && wait < 32 * 60 * 1000, 'the checkout closes before the slot is free again');
    const id = `cs_${(made += 1)}`;
    sessions[id] = { status: 'open', payment_status: 'unpaid' };
    return Response.json({ id, url: `https://checkout.stripe.com/${id}` });
  };
  const find = (name) => requests.listRequests().filter((request) => request.name === name).pop();
  const answer = (name, session) => { sessions[find(name).checkout_id] = session; return requests.refreshPayments(); };
  const buy = (name) => promote.submitPromoteRequest(form({ name }));

  // Five people at once: two can pay
  const tries = await Promise.allSettled(['A', 'B', 'C', 'D', 'E'].map(buy));
  assert.equal(tries.filter((result) => result.status === 'fulfilled').length, 2);
  assert.equal(made, 2);
  assert.equal(promote.slotsRemaining(), 0);
  assert.equal(promote.slotsRemaining(Date.now() + 36 * 60 * 1000), 2, 'a hold ends');
  const [a, b] = requests.listRequests().map((request) => request.name);
  assert.equal((await buy(a)).checkout_url, 'https://checkout.stripe.com/cs_1', 'back from the checkout');
  assert.equal(made, 2);

  // Refused while the checkout was open, then paid: the owner has to know
  requests.close(find(a).id, { by: 'x' });
  assert.equal(requests.needsRefund(find(a)), false);
  await answer(a, { status: 'complete', payment_status: 'paid' });
  assert.equal(find(a).status, 'refused');
  assert.equal(requests.needsRefund(find(a)), true);
  requests.markRefunded(find(a).id, { by: 'x' });
  assert.equal(requests.needsRefund(find(a)), false);

  // A bank payment takes days and keeps its slot. A checkout that costs nothing is paid.
  await answer(b, { status: 'complete', payment_status: 'unpaid' });
  assert.deepEqual([find(b).status, find(b).payment], ['waiting', 'processing']);
  assert.equal(promote.slotsRemaining(Date.now() + 5 * 24 * 60 * 60 * 1000), 1);
  await answer(b, { status: 'complete', payment_status: 'no_payment_required' });
  assert.equal(find(b).payment, 'paid');

  // Approved while Stripe answers "expired": it stays live
  await buy('F');
  during = () => { during = () => {}; requests.approve(find('F').id, { maxLive: 2, paymentChecked: true, by: 'x' }); };
  await answer('F', { status: 'expired', payment_status: 'unpaid' });
  assert.equal(find('F').status, 'live');
  requests.close(find('F').id, { by: 'x' });

  // No checkout: nothing waits, and the slot is free
  broken = true;
  await assert.rejects(() => buy('G'), (err) => err.status === 502);
  assert.equal(find('G').status, 'failed');
  assert.equal(promote.slotsRemaining(), 1);
  broken = false;
  await buy('H');
  await answer('H', { status: 'expired', payment_status: 'unpaid' });
  assert.equal(find('H').status, 'expired');

  globalThis.fetch = realFetch;
  delete process.env.STRIPE_SECRET_KEY;
  fs.rmSync(process.env.MCP_PROMOTE_REQUESTS_PATH);
}

async function toolAnswers(base) {
  const args = {
    search_mcp_servers: { query: 'asana' }, get_mcp_server: { slug: 'asana' }, recommend_mcp_servers: { task: 'project management', use_case: 'project management' }, list_mcp_topics: {},
    compare_mcp_servers: { slugs: ['asana', 'notion'] }, generate_mcp_config: { slug: 'asana', slugs: ['asana'] }, build_mcp_stack: { goal: 'project management', use_case: 'project management' },
    generate_mcp_stack_export: { slugs: ['asana'] }, resolve_agent_interface: { task: 'project management', query: 'project management', intent: 'project management' }, inspect_vendor_surfaces: { domain: 'asana.com', vendor: 'asana.com' }, get_vetted_pack: { id: 'project-management', pack: 'project-management' },
  };
  const names = (typeof toolDefinitions === 'function' ? toolDefinitions() : toolDefinitions).map((tool) => tool.name);
  const answers = {};
  for (const name of names) {
    if (name === 'check_mcp_server_health') continue; // asks the network
    assert.ok(args[name], `${name} is a new tool: give it an example here`);
    answers[name] = JSON.stringify(await handleToolCall(name, args[name]));
  }
  const host = loadCatalog().sites[0].host;
  for (const url of ['/api/webmcp/v1/stats', '/api/webmcp/v1/sites', `/api/webmcp/v1/sites/${host}`, '/api/webmcp/v1/tools', '/api/webmcp/v1/self']) {
    const res = await realFetch(base + url);
    assert.equal(res.status, 200, url);
    answers[url] = await res.text();
  }
  return answers;
}

async function main() {
  testForm();
  await testPayments();
  const user = { admin: false };
  const app = express();
  app.set('view engine', 'ejs');
  app.set('views', path.join(root, 'views'));
  app.use(express.urlencoded({ extended: false }));
  app.use((req, res, next) => { res.locals.cspNonce = 'n'; req.session = { csrfToken: 'token' }; next(); });
  registerWebmcpRoutes(app);
  registerSponsorAdmin(app, {
    requireAuth: (req, res, next) => { req.user = { id: 7 }; next(); },
    requireAdmin: (req, res, next) => (user.admin ? next() : res.status(403).end()),
  });
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = (action, body) => realFetch(`${base}/admin/sponsors/${action}`, { method: 'POST', redirect: 'manual', body: new URLSearchParams({ _csrf: 'token', ...body }) });
  const top = () => getTop100McpServers().map((row) => row.slug);

  try {
    // Nothing sold: the open spot
    assert.match(await box(promote.presentSponsorBox()), /Sponsored spot[^]*Your site, product or service here\.[^]*href="\/mcp\/promote"[^]*Promote · \$249\/mo/);
    const before = { top: top(), quality: JSON.stringify(findMcpServerBySlug('asana').quality), answers: await toolAnswers(base) };

    // A request alone changes nothing on the site, and does not take a slot
    const mails = [];
    const sent = await promote.submitPromoteRequest(form(), { notify: async (request) => mails.push(request.name) });
    assert.equal(sent.ok, true);
    assert.equal(sent.invoice, true);
    assert.deepEqual(mails, [`${MARK} One`]);
    const [first] = requests.listRequests();
    assert.equal(first.status, 'waiting');
    assert.equal(promote.presentSponsorBox().open, true);
    assert.equal(promote.slotsRemaining(), 2);

    // Only an admin, with a token, after the payment
    assert.equal((await realFetch(`${base}/admin/sponsors`)).status, 403);
    assert.equal((await post('approve', { id: first.id, payment_checked: '1' })).status, 403);
    user.admin = true;
    assert.equal((await post('approve', { id: first.id, payment_checked: '1', _csrf: 'wrong' })).status, 403);
    assert.equal((await post('approve', { id: first.id })).status, 409);
    assert.equal(requests.listRequests()[0].status, 'waiting');
    const adminPage = await (await realFetch(`${base}/admin/sponsors`)).text();
    assert.match(adminPage, /One &lt;b&gt;line&lt;\/b&gt; about it/);
    assert.equal((await post('approve', { id: first.id, payment_checked: '1' })).status, 303);

    // One sold: always that one, labelled, with the right link
    for (let i = 0; i < 3; i += 1) assert.equal(promote.presentSponsorBox().name, `${MARK} One`);
    const sold = await box(promote.presentSponsorBox());
    assert.match(sold, /<h2[^>]*>Sponsored<\/h2>/);
    assert.match(sold, /href="https:\/\/example\.com\/product" target="_blank" rel="sponsored noopener"/);
    assert.match(sold, /One &lt;b&gt;line/);
    assert.equal(promote.presentSponsorRail().filled.length, 1);
    assert.equal(promote.presentSponsorRail().open.length, 1);

    // Stripe: a paid request holds the second slot before approval, so nobody can buy it a third time
    process.env.STRIPE_SECRET_KEY = 'sk_test_stub';
    const calls = [];
    let session = { status: 'open', payment_status: 'unpaid' };
    globalThis.fetch = async (url, options = {}) => {
      calls.push([options.method || 'GET', url]);
      if (options.method === 'POST') return Response.json({ id: 'cs_test_1', url: 'https://checkout.stripe.com/c/1' });
      return Response.json(session);
    };
    const second = await promote.submitPromoteRequest(form({ name: `${MARK} Two`, link: 'https://two.example.com' }));
    assert.equal(second.checkout_url, 'https://checkout.stripe.com/c/1');
    assert.equal(promote.slotsRemaining(), 0);
    session = { status: 'complete', payment_status: 'paid' };
    await assert.rejects(() => promote.submitPromoteRequest(form({ name: 'Three' })), /taken/);
    assert.equal(promote.slotsRemaining(), 0);
    const two = requests.listRequests().find((request) => request.name === `${MARK} Two`);
    assert.equal(two.payment, 'paid');
    assert.ok(calls.every(([method, url]) => method === 'GET' || url.endsWith('/checkout/sessions')), 'we never charge, refund or cancel');
    assert.equal((await post('approve', { id: two.id })).status, 303);
    globalThis.fetch = realFetch;
    delete process.env.STRIPE_SECRET_KEY;

    // Two sold: they take turns
    const turns = Array.from({ length: 6 }, () => promote.presentSponsorBox().name);
    assert.deepEqual(new Set(turns).size, 2);
    turns.forEach((name, i) => assert.notEqual(name, turns[i + 1]));

    // A third cannot go live
    const extra = requests.addRequest({ ...promote.validatePromoteInput(form({ name: 'Extra' })), created_at: new Date().toISOString() });
    assert.equal((await post('approve', { id: extra.id, payment_checked: '1' })).status, 409);
    assert.equal((await post('close', { id: extra.id })).status, 303);
    assert.equal(requests.listRequests().find((request) => request.id === extra.id).status, 'refused');

    // Sponsors are on the pages, and never in a ranking, a score or anything a tool answers
    const host = loadCatalog().sites[0].host;
    assert.match(await (await realFetch(`${base}/webmcp/sites/${host}`)).text(), new RegExp(`Sponsored<[^]*${MARK}`));
    const after = await toolAnswers(base);
    for (const [name, answer] of Object.entries(after)) assert.ok(!answer.includes(MARK) && !/two\.example\.com/.test(answer), `${name} carries an ad`);
    for (const name of ['search_mcp_servers', 'recommend_mcp_servers', '/api/webmcp/v1/sites']) assert.equal(after[name].length, before.answers[name].length, name);
    assert.deepEqual(top(), before.top);
    assert.equal(JSON.stringify(findMcpServerBySlug('asana').quality), before.quality);
    for (const file of ['public/js/influzer-webmcp.js', 'services/mcpDiscoveryTools.js', 'services/mcpDiscoveryMcpService.js', 'services/agentRouter.js', 'plugins/chatgpt-influzer-discovery/plugin.json', 'plugins/chatgpt-influzer-discovery/mcp.json']) {
      assert.doesNotMatch(fs.readFileSync(path.join(root, file), 'utf8'), /PromoteService|sponsorRequests|sponsor-box|mcp-promote/, file);
    }

    // Stopped: the spot is free again
    for (const request of requests.listRequests().filter((r) => r.status === 'live')) assert.equal((await post('close', { id: request.id })).status, 303);
    assert.equal(promote.presentSponsorBox().open, true);

    // A damaged file hides ads and is never written over
    fs.writeFileSync(process.env.MCP_PROMOTE_REQUESTS_PATH, '{broken');
    assert.equal(promote.presentSponsorBox().open, true);
    await assert.rejects(() => promote.submitPromoteRequest(form()));
    assert.equal(fs.readFileSync(process.env.MCP_PROMOTE_REQUESTS_PATH, 'utf8'), '{broken');

    // The offer makes no claim about traffic.
    const offer = promote.getPromoteOffer(Date.now(), { includeMediaKit: true });
    assert.deepEqual([offer.media_kit.audience, offer.media_kit.as_of, offer.media_kit.methodology], [null, null, '']);
    const offerPage = await ejs.renderFile(path.join(root, 'views/mcp-promote.ejs'), {
      pageTitle: 't', metaDescription: 'd', canonicalUrl: 'https://www.influzer.ai/mcp/promote', offer, mediaKit: offer.media_kit, prospects: offer.prospects,
      sponsorRail: promote.presentSponsorRail(), paid: false, canceled: false, presetSlug: '', presetServer: null, limits: promote.LIMITS, assetVersion: '1', cspNonce: 'n', navPath: '/mcp/promote',
    });
    assert.match(offerPage, /Sponsor media kit/);
    assert.match(offerPage, /Where the ad sits/);
    assert.doesNotMatch(offerPage, /unique visitors|pageviews|Numbers as of|human UV/i);
    const terms = await ejs.renderFile(path.join(root, 'views/mcp-promote-terms.ejs'), { pageTitle: 't', metaDescription: 'd', canonicalUrl: 'https://www.influzer.ai/mcp/promote/terms', terms: promote.getPromoteTerms(), assetVersion: '1', cspNonce: 'n', navPath: '/mcp/promote/terms' });
    assert.match(terms, /refund the full amount/);
    assert.match(terms, /never part of an answer from our MCP server/);
  } finally {
    globalThis.fetch = realFetch;
    server.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
  console.log('sponsor spot ok');
}

main().then(() => process.exit(0), (err) => { console.error(err); process.exit(1); });
