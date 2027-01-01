'use strict';

/**
 * Paid Sponsored placements. Ads, not quality. Two $249 slots ≈ $500/month hosting.
 * Buyers sit labeled at the top of homepage, /mcp, and the handshake scoreboard, and in the side column of listing pages.
 * They pay first, and the owner approves each one on /admin/sponsors before it is shown.
 * Never use this module for anything an MCP or WebMCP tool answers. scripts/test-sponsor-spot.js checks that.
 */

const fs = require('fs');
const path = require('path');
const { findMcpServerBySlug, getTop100McpServers } = require('./mcpDirectoryService');
const { remoteHostPresentation } = require('./mcpInstallSnippets');
const { getPromoteTerms, hasAcceptedPromoteTerms, TERMS_VERSION, TERMS_PATH } = require('./mcpPromoteTerms');
const requests = require('./sponsorRequests');
const { getSponsorAudience } = require('./sponsorAudience');

const SITE_BASE = 'https://www.influzer.ai';
const SLOTS_PATH = path.join(__dirname, '..', 'data', 'mcp-promote-slots.json');
const MEDIA_KIT_PATH = path.join(__dirname, '..', 'data', 'mcp-sponsor-media-kit.json');
const PROSPECT_STATUSES = new Set(['live_ok', 'auth_required']);
const DEFAULT_PROSPECT_LIMIT = 25;

const DEFAULT_PRODUCT = {
  id: 'scoreboard-pin',
  name: 'Sponsored placement',
  price_usd: 249,
  currency: 'usd',
  interval_days: 30,
  max_concurrent: 2,
};

const PLACEMENTS = [
  {
    id: 'home',
    label: 'Homepage',
    where: 'First band after search — labeled Sponsored, above the fund meter',
  },
  {
    id: 'directory',
    label: 'MCP directory',
    where: 'Top of /mcp and /mcp/all — above the organic Top 100 list',
  },
  {
    id: 'webmcp',
    label: 'WebMCP directory',
    where: 'Top of /webmcp — labeled Sponsored, not a WebMCP listing',
  },
  {
    id: 'scoreboard',
    label: 'Scoreboard',
    where: 'Pinned above the handshake table — not mixed into rank',
  },
  {
    id: 'listing-pages',
    label: 'Every listing page',
    where: 'Small labeled box in the side column of all MCP server and WebMCP site pages. Two sponsors take turns',
  },
  {
    id: 'listing',
    label: 'Your listing',
    where: 'If you are listed: a Sponsored pill on that page, so the ad is labeled there too',
  },
];

function readJson(filePath, fallback) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

function loadConfig() {
  const raw = readJson(SLOTS_PATH, {});
  return {
    product: { ...DEFAULT_PRODUCT, ...(raw.product || {}) },
    slots: Array.isArray(raw.slots) ? raw.slots : [],
  };
}

function isSlotActive(slot, now = Date.now()) {
  if (!slot || slot.active === false) return false;
  if (slot.starts_at && Date.parse(slot.starts_at) > now) return false;
  if (slot.ends_at && Date.parse(slot.ends_at) <= now) return false;
  return Boolean(slot.slug || slot.name || slot.href);
}

/** What is sold and live: slots kept in git first, then the requests the owner approved. */
function getActivePins(now = Date.now()) {
  const { slots, product } = loadConfig();
  const approved = requests.listRequestsSafe().filter((request) => request.status === 'live');
  return [...slots, ...approved].filter((s) => isSlotActive(s, now)).slice(0, product.max_concurrent);
}

/** A link to one of our own pages stays inside the site. */
function ownPath(href) {
  const path = href.startsWith(`${SITE_BASE}/`) ? href.slice(SITE_BASE.length) : '';
  return path && !/^\/[/\\]/.test(path) ? path : href; // a browser reads //example.com as another site
}

/** The listing an ad is for, when its link is the address of a listing. That page then gets the Sponsored label. */
function listingOf(href) {
  const [, slug] = /^https:\/\/(?:www\.)?influzer\.ai\/mcp\/([a-z0-9-]+)\/?$/i.exec(href) || [];
  return (slug && findMcpServerBySlug(slug.toLowerCase())) || null;
}

function isSponsoredSlug(slug, now = Date.now()) {
  const needle = String(slug || '')
    .trim()
    .toLowerCase()
    .replace(/^\/mcp\//, '');
  if (!needle) return false;
  return getActivePins(now).some((s) => String(s.slug || '').toLowerCase() === needle);
}

function presentPin(slot) {
  const server = slot?.slug ? findMcpServerBySlug(slot.slug) : null;
  const name = slot?.name || (server && server.name) || 'Sponsored listing';
  const href = ownPath(slot?.href || (server ? `/mcp/${server.slug}` : slot?.url || '/mcp/promote'));
  const sourceBlurb = slot?.blurb || (server && server.description) || 'Paid placement. Handshake facts are not for sale.';
  const external = /^https:\/\//i.test(href);
  return {
    filled: true,
    open: false,
    slug: (server && server.slug) || slot?.slug || null,
    name,
    blurb: String(sourceBlurb).replace(/\s+/g, ' ').trim().slice(0, 180),
    href,
    cta: external ? 'Visit' : 'Open listing',
    initial: String(name).charAt(0).toUpperCase() || 'S',
    category: (server && server.category) || '',
    sponsor_label: 'Sponsored',
    sponsored: true,
    safety_badge: null,
    rel: external ? 'sponsored noopener' : undefined,
    external,
  };
}

function presentOpenSlot(product = DEFAULT_PRODUCT) {
  return {
    filled: false,
    open: true,
    slug: null,
    name: 'Your site, product or service here',
    blurb: `Labeled Sponsored on the homepage, /mcp, /webmcp, listing pages, and handshake scoreboard. $${product.price_usd}/month. Rank is not for sale.`,
    href: '/mcp/promote',
    cta: 'Buy this slot',
    initial: '+',
    category: '',
    sponsor_label: 'Available',
    sponsored: false,
    safety_badge: null,
    rel: undefined,
    external: false,
  };
}

function presentSponsorRail(now = Date.now()) {
  const { product } = loadConfig();
  const filled = getActivePins(now).map(presentPin);
  const remaining = slotsRemaining(now);
  const open = Array.from({ length: remaining }, () => presentOpenSlot(product));
  return {
    filled,
    open,
    items: [...filled, ...open],
    max: product.max_concurrent,
    remaining,
    price_usd: product.price_usd,
    kicker: 'Sponsored · paid placement · handshake unchanged',
    safety_badge: null,
  };
}

let turn = 0;

/** The box in the side column of a listing page. Two sponsors take turns. Null when both slots are sold and none is live yet. */
function presentSponsorBox(now = Date.now()) {
  const { product } = loadConfig();
  const pins = getActivePins(now);
  if (pins.length) {
    turn = (turn + 1) % pins.length;
    return presentPin(pins[turn]);
  }
  return slotsRemaining(now) ? { open: true, price_usd: product.price_usd } : null;
}

/** A slot is taken while its sponsor is live, while a sponsor waits for approval, and while somebody is paying. */
function slotsRemaining(now = Date.now()) {
  const { product } = loadConfig();
  const waiting = requests.listRequestsSafe().filter((request) => requests.holdsSlot(request, now)).length;
  return Math.max(0, product.max_concurrent - getActivePins(now).length - waiting);
}

/**
 * Public media kit for /mcp/promote: audience figures counted once a day, plus live scarcity.
 * Until the first count is done, the figures in the file are shown with the date in the file.
 */
function getSponsorMediaKit(now = Date.now()) {
  const curated = readJson(MEDIA_KIT_PATH, {});
  const counted = getSponsorAudience();
  const offerBits = (() => {
    const { product } = loadConfig();
    const remaining = slotsRemaining(now);
    return {
      price_usd: product.price_usd,
      max_concurrent: product.max_concurrent,
      remaining,
      slots_sold: product.max_concurrent - remaining,
      monthly_if_sold_out_usd: product.price_usd * product.max_concurrent,
    };
  })();
  const top100 = getTop100McpServers();
  let liveOk = 0;
  let authRequired = 0;
  let httpsHosts = 0;
  for (const server of top100) {
    const status = (server.quality && server.quality.live_status) || 'not_probed';
    if (status === 'live_ok') liveOk += 1;
    if (status === 'auth_required') authRequired += 1;
    if (remoteHostPresentation(server).kind === 'fixed') httpsHosts += 1;
  }
  return {
    as_of: counted?.as_of || curated.as_of || null,
    methodology: counted?.methodology || curated.methodology || '',
    pitch: curated.pitch || null,
    audience: counted ? { ...curated.audience, ...counted.audience } : curated.audience || null,
    intent_surfaces: Array.isArray(curated.intent_surfaces) ? curated.intent_surfaces : [],
    placements: PLACEMENTS.map((p) => ({
      ...p,
      see_live: p.id === 'home' ? '/' : p.id === 'directory' ? '/mcp' : p.id === 'webmcp' ? '/webmcp' : p.id === 'scoreboard' ? '/mcp/scoreboard' : '/mcp/promote',
    })),
    live: {
      top100: top100.length,
      live_ok: liveOk,
      auth_required: authRequired,
      https_hosts: httpsHosts,
      ...offerBits,
    },
    contact: 'hello@influzer.ai',
    terms_path: TERMS_PATH,
  };
}

/**
 * Scoreboard pull for outbound: Top 100 with a real handshake signal + HTTPS host.
 * Public facts only — same data as /mcp/scoreboard.
 */
function getPromoteProspects(limit = DEFAULT_PROSPECT_LIMIT) {
  const capped = Math.max(1, Math.min(Number(limit) || DEFAULT_PROSPECT_LIMIT, 100));
  const sponsored = new Set(getActivePins().map((s) => String(s.slug || '').toLowerCase()).filter(Boolean));
  const rows = [];
  getTop100McpServers().forEach((server, i) => {
    const status = (server.quality && server.quality.live_status) || 'not_probed';
    if (!PROSPECT_STATUSES.has(status)) return;
    const host = remoteHostPresentation(server);
    if (host.kind !== 'fixed' || !host.remote_url) return;
    const slug = server.slug;
    rows.push({
      rank: i + 1,
      slug,
      name: server.name,
      category: server.category || '',
      live_status: status,
      live_status_label: (server.quality && server.quality.live_status_label) || status,
      host_label: host.label,
      remote_url: host.remote_url,
      page_url: `/mcp/${slug}`,
      promote_url: `/mcp/promote?slug=${encodeURIComponent(slug)}`,
      sponsored: sponsored.has(String(slug).toLowerCase()),
      official: Boolean(server.official),
    });
  });
  return {
    generated_at: new Date().toISOString(),
    limit: capped,
    total: rows.length,
    note: 'Public Top 100 handshake pull — live_ok / auth_required with a fixed HTTPS host. For outbound, not a private CRM.',
    items: rows.slice(0, capped),
  };
}

function formatProspectsTsv(prospects) {
  const pack = prospects || getPromoteProspects();
  const header = ['rank', 'name', 'slug', 'status', 'host', 'listing', 'promote', 'sponsored'].join('\t');
  const lines = (pack.items || []).map((r) =>
    [
      r.rank,
      r.name,
      r.slug,
      r.live_status,
      r.host_label,
      `${SITE_BASE}${r.page_url}`,
      `${SITE_BASE}${r.promote_url}`,
      r.sponsored ? 'yes' : 'no',
    ].join('\t'),
  );
  return [header, ...lines].join('\n');
}

function getPromoteOffer(now = Date.now(), opts = {}) {
  const includeMediaKit = Boolean(opts && opts.includeMediaKit);
  const { product } = loadConfig();
  const remaining = slotsRemaining(now);
  const monthlyIfSoldOut = product.price_usd * product.max_concurrent;
  const slotsSold = product.max_concurrent - remaining;
  const fundedUsd = slotsSold * product.price_usd;
  const fundedPct = monthlyIfSoldOut ? Math.round((fundedUsd / monthlyIfSoldOut) * 100) : 0;
  const offer = {
    product,
    remaining,
    slots_sold: slotsSold,
    funded_usd: fundedUsd,
    funded_pct: fundedPct,
    sold_out: remaining === 0,
    monthly_if_sold_out_usd: monthlyIfSoldOut,
    stripe_ready: Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_PROMOTE_PRICE_ID),
    payment_link: process.env.STRIPE_PROMOTE_PAYMENT_LINK || null,
    contact: 'hello@influzer.ai',
    placements: PLACEMENTS,
    includes: [
      `Labeled Sponsored card at the top of the homepage ($${product.price_usd}/mo)`,
      'Labeled Sponsored card at the top of /mcp and /mcp/all',
      'Labeled Sponsored card at the top of /webmcp (an ad, not a WebMCP listing)',
      'Labeled Sponsored box on every MCP server and WebMCP site page (two sponsors take turns)',
      'Labeled Sponsored pin above the handshake scoreboard',
      'Sponsored pill on your own listing page, if you have one',
    ],
    excludes: [
      'Not a SAFE or “approved” badge',
      'Does not change live_ok / auth_required / unreachable',
      'Does not buy Top 100 catalog rank, a score or verification',
      'Never shown in answers of our MCP server, plugins or tools',
      'Not shown before we approve it',
    ],
    terms: getPromoteTerms(),
    terms_path: TERMS_PATH,
    terms_version: TERMS_VERSION,
    safety_badge: null,
  };
  if (includeMediaKit) {
    const prospects = getPromoteProspects();
    offer.media_kit = getSponsorMediaKit(now);
    offer.prospects = prospects;
    offer.prospects_tsv = formatProspectsTsv(prospects);
  }
  return offer;
}

const LIMITS = { company: 120, name: 60, line: 90, note: 500 };

function bad(message) {
  return Object.assign(new Error(message), { status: 400 });
}

/** One line of plain text. Characters that hide or turn text around have no place in an ad. */
function cleanLine(value, label, max) {
  const text = String(value || '').replace(/\s+/g, ' ').trim();
  if (/[\p{Cc}\p{Cf}\p{Co}]/u.test(text.replace(/\u200d/g, ''))) throw bad(`${label} has hidden characters. Type it again without them.`);
  if (text.length > max) throw bad(`${label} can have ${max} characters at most.`);
  return text;
}

function cleanLink(value) {
  let url;
  try {
    url = new URL(String(value || '').trim());
  } catch {
    throw bad('A full HTTPS link is required, such as https://example.com.');
  }
  if (url.protocol !== 'https:') throw bad('The link must start with https://');
  if (url.username || url.password || url.port || url.href.length > 500 || !/^([a-z0-9-]+\.)+[a-z][a-z0-9-]+$/i.test(url.hostname)) {
    throw bad('The link must be a public web address without a password or port.');
  }
  return url.href;
}

/**
 * A website, product or service needs a company, a name, one line and a link.
 * An MCP server that is listed here can send only its slug: the rest comes from the listing.
 */
function validatePromoteInput(body) {
  const email = String(body?.email || '')
    .trim()
    .toLowerCase();
  const slug = String(body?.slug || '')
    .trim()
    .toLowerCase()
    .replace(/^\/mcp\//, '');
  if (!hasAcceptedPromoteTerms(body)) throw bad('You must accept the Sponsored Placement Terms before checkout.');
  if (email.length > 254 || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email)) throw bad('A real email is required.');
  const server = slug ? findMcpServerBySlug(slug) : null;
  if (slug && !server) throw bad('Unknown listing slug. Submit the server first, or leave the slug out.');

  const company = cleanLine(body?.company, 'Company', LIMITS.company);
  const name = cleanLine(body?.name, 'The name', LIMITS.name) || (server ? server.name.slice(0, LIMITS.name) : '');
  const line = cleanLine(body?.line, 'The line of text', LIMITS.line) || (server ? String(server.description || '').replace(/\s+/g, ' ').trim().slice(0, LIMITS.line) : '');
  if (!server && !company) throw bad('Your company is required.');
  if (!name) throw bad('The name to show is required.');
  if (!line) throw bad('One line about it is required.');
  const listingUrl = server ? `${SITE_BASE}/mcp/${server.slug}` : '';
  const href = cleanLink(body?.link || listingUrl || body?.url);
  return {
    email,
    slug: listingOf(href)?.slug || '',
    company,
    name,
    blurb: line,
    href,
    note: String(body?.note || '').trim().slice(0, LIMITS.note),
    accept_terms: true,
    terms_version: TERMS_VERSION,
  };
}

/** Stripe keeps a checkout open for at least 30 minutes. The slot is held a little longer. */
const CHECKOUT_MS = 31 * 60 * 1000;
const HOLD_MS = CHECKOUT_MS + 4 * 60 * 1000;

async function createStripeCheckout(input) {
  const secret = process.env.STRIPE_SECRET_KEY;
  if (!secret) return null;
  const { product } = loadConfig();
  const params = new URLSearchParams();
  const priceId = process.env.STRIPE_PROMOTE_PRICE_ID;
  // Recurring Stripe prices (Influzer Promo $249/month) need subscription mode.
  const mode = priceId
    ? String(process.env.STRIPE_PROMOTE_MODE || 'subscription')
    : 'payment';
  params.set('mode', mode);
  params.set('expires_at', String(Math.floor((Date.now() + CHECKOUT_MS) / 1000)));
  params.set('success_url', `${SITE_BASE}/mcp/promote?paid=1`);
  params.set('cancel_url', `${SITE_BASE}/mcp/promote?canceled=1`);
  params.set('customer_email', input.email);
  params.set('client_reference_id', input.id);
  params.set('metadata[slug]', input.slug || '');
  params.set('metadata[company]', input.company || '');
  params.set('metadata[product]', product.id);
  params.set('metadata[terms_version]', input.terms_version || TERMS_VERSION);
  params.set('metadata[terms_accepted]', '1');
  if (priceId) {
    params.set('line_items[0][price]', priceId);
    params.set('line_items[0][quantity]', '1');
  } else {
    params.set('line_items[0][quantity]', '1');
    params.set('line_items[0][price_data][currency]', product.currency);
    params.set('line_items[0][price_data][unit_amount]', String(Math.round(product.price_usd * 100)));
    params.set('line_items[0][price_data][product_data][name]', `${product.name} (${product.interval_days} days)`);
    params.set(
      'line_items[0][price_data][product_data][description]',
      'Labeled Sponsored placement on the Influzer homepage, /mcp, /webmcp, listing pages, and handshake scoreboard, after approval. Not a SAFE badge.',
    );
  }

  const res = await fetch('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${secret}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: params,
  });
  const json = await res.json();
  if (!res.ok || !json.url) {
    const err = new Error(json.error?.message || 'Stripe checkout failed');
    err.status = 502;
    throw err;
  }
  return { id: json.id, url: json.url };
}

/** @param {{ notify?: (request: object) => Promise<unknown> }} options */
async function submitPromoteRequest(body, { notify } = {}) {
  const input = validatePromoteInput(body);
  // Somebody may have paid since the last look
  await requests.refreshPayments();
  const same = requests.listRequests().find((request) => request.checkout_url && request.payment === 'unknown' && requests.holdsSlot(request)
    && ['email', 'company', 'name', 'blurb', 'href'].every((key) => request[key] === input[key]));
  const offer = getPromoteOffer();
  if (same) return promoteAnswer(offer, same.checkout_url); // back from the checkout: the same one is still open
  if (offer.sold_out) {
    const err = new Error('Both sponsored slots are taken, or being paid for right now. Try again in half an hour, or email hello@influzer.ai to waitlist.');
    err.status = 409;
    throw err;
  }

  const now = new Date().toISOString();
  const request = requests.addRequest({
    ...input,
    created_at: now,
    product_id: offer.product.id,
    price_usd: offer.product.price_usd,
    terms_path: TERMS_PATH,
    terms_accepted_at: now,
    // From here nobody else can start to pay for this slot
    ...(process.env.STRIPE_SECRET_KEY ? { holds_until: new Date(Date.now() + HOLD_MS).toISOString() } : {}),
  });

  const paymentLink = process.env.STRIPE_PROMOTE_PAYMENT_LINK || null;
  let checkout;
  try {
    checkout = await createStripeCheckout(request);
  } catch (err) {
    requests.updateRequest(request.id, { status: 'failed' });
    throw err;
  }
  if (checkout?.id) requests.updateRequest(request.id, { checkout_id: checkout.id, checkout_url: checkout.url });
  if (notify) Promise.resolve(notify(request)).catch((err) => console.error('Sponsor request email failed:', err.message));

  return promoteAnswer(offer, checkout?.url || paymentLink);
}

function promoteAnswer(offer, checkoutUrl) {
  return {
    ok: true,
    remaining: offer.remaining,
    checkout_url: checkoutUrl,
    invoice: !checkoutUrl,
    contact: 'hello@influzer.ai',
    note: 'Sponsored placement is an ad. We check each one before it is shown. Handshake status is not for sale. Policy violations may be removed without refund.',
    terms_version: TERMS_VERSION,
    terms_path: TERMS_PATH,
    safety_badge: null,
  };
}

module.exports = {
  loadConfig,
  getActivePins,
  presentPin,
  presentOpenSlot,
  presentSponsorRail,
  presentSponsorBox,
  isSponsoredSlug,
  slotsRemaining,
  getSponsorMediaKit,
  getPromoteProspects,
  formatProspectsTsv,
  getPromoteOffer,
  submitPromoteRequest,
  validatePromoteInput,
  isSlotActive,
  DEFAULT_PRODUCT,
  PLACEMENTS,
  LIMITS,
  getPromoteTerms,
  TERMS_VERSION,
  TERMS_PATH,
};
