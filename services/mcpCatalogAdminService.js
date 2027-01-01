// ================================
//  MCP catalog admin — review submissions, add to manual catalog
// ================================

const fs = require('fs');
const path = require('path');
const { requireAuth } = require('../auth');
const { clientErrorMessage } = require('../utils/safeError');
const {
  clearMcpCache,
  getMcpCategories,
  getAllMcpServers,
  findMcpServerBySlug,
  isInTop100,
  getOldSlugs,
  describeOldSlug,
  listingAddress,
} = require('./mcpDirectoryService');
const { noteEdits } = require('../scripts/utils/mcp-listing-edits');
const { nextAddressChange, clearAddressChanges } = require('./mcpAddressChange');
const { sendMcpApprovalEmail, sendMcpFeedbackEmail } = require('../emailService');
const {
  fetchLiveMcpTools,
  suggestApiMcpUrl,
} = require('../scripts/utils/mcp-live-client');
const { assertSafePublicUrl } = require('./webmcp/ssrf');
const { scanListingText, sanitizeTools } = require('./mcpSourceSafety');
const { parseToolLines: parseToolsFromText, oddToolNames, MAX_NAME } = require('./mcpToolText');
const { redactSubmission, testAccountListFields } = require('./mcpSubmissionService');
const { LABELS, WITHOUT_TOOLS, sameTools } = require('./submitFlow/labels');
const submitTest = require('./submitFlow/experiment');
const reviewEvidence = require('./mcpReviewEvidence');
const {
  probeEndpointForTools,
  DEFAULT_ACCOUNTS_PATH,
} = require('../scripts/utils/mcp-probe-auth');
const { probeMailboxStatus, readProbeInbox } = require('../scripts/utils/mcp-probe-mailbox');

const SUBMISSIONS_DIR = path.join(__dirname, '..', 'data', 'mcp-submissions');
const MANUAL_PATH = path.join(__dirname, '..', 'data', 'mcp-servers-manual.json');
const PINNED_PATH = path.join(__dirname, '..', 'data', 'mcp-top100-pinned.json');

function ensureSubmissionsDir() {
  if (!fs.existsSync(SUBMISSIONS_DIR)) {
    fs.mkdirSync(SUBMISSIONS_DIR, { recursive: true });
  }
}

function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/^https?-/, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

function readManualFile() {
  if (!fs.existsSync(MANUAL_PATH)) {
    return { categories: getMcpCategories(), servers: [] };
  }
  return JSON.parse(fs.readFileSync(MANUAL_PATH, 'utf8'));
}

function writeManualFile(data) {
  fs.writeFileSync(MANUAL_PATH, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
  clearAddressChanges();
  clearMcpCache();
}

function readSubmissionFile(id) {
  const safeId = path.basename(String(id));
  const filePath = path.join(SUBMISSIONS_DIR, `${safeId}.json`);
  if (!fs.existsSync(filePath)) return null;
  const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  return { id: safeId, filePath, ...raw };
}

/** Stored data that cannot be read must not stop a reviewer from opening the submission or the queue. */
function storedReview(sub) {
  try {
    return reviewEvidence.assess(sub);
  } catch (err) {
    console.error('MCP review result error:', sub.id, err.message);
    return { status: 'unchecked', label: reviewEvidence.STATUSES.unchecked, reasons: ['The stored result could not be read'], checkedAt: null, checks: [], suggestions: [] };
  }
}

function reviewSummary(sub) {
  const { status, label, reasons, checkedAt } = storedReview(sub);
  return { status, label, reasons, checkedAt };
}

/** A damaged file stays visible in the queue, and the others keep working. */
function readForList(id) {
  try {
    return readSubmissionFile(id);
  } catch (err) {
    console.error('MCP submission file error:', id, err.message);
    return { id, serverName: `Damaged file: ${id}` };
  }
}

const runningChecks = new Map(); // by submission, so that two clicks give one check

/**
 * Checks the addresses of a submission again. Changes that the reviewer typed are checked but not stored:
 * the table says something about what was submitted.
 */
async function checkSubmission(id, body = {}, deps = undefined) {
  const sub = readSubmissionFile(id);
  if (!sub) return null;
  const changes = sub.kind === 'webmcp' ? {} : reviewEvidence.realChanges(sub, body);
  if (Object.keys(changes).length) {
    const facts = await reviewEvidence.collectFacts(sub, { changes, deps });
    return { saved: false, review: reviewEvidence.assess(sub, { facts, changes, deps }) };
  }
  if (!runningChecks.has(sub.id)) {
    runningChecks.set(sub.id, reviewEvidence.collectFacts(sub, { deps }).then((facts) => {
      // Read again: the submission can be approved or answered while the check runs.
      const { filePath, id: fileId, ...data } = readSubmissionFile(sub.id);
      fs.writeFileSync(filePath, `${JSON.stringify({ ...data, reviewFacts: facts }, null, 2)}\n`, 'utf8');
    }).finally(() => runningChecks.delete(sub.id)));
  }
  await runningChecks.get(sub.id);
  return { saved: true, review: reviewEvidence.assess(readSubmissionFile(sub.id), { deps }) };
}

function listSubmissions({ status } = {}) {
  ensureSubmissionsDir();
  const items = fs
    .readdirSync(SUBMISSIONS_DIR)
    .filter((f) => f.endsWith('.json'))
    .map((filename) => {
      const id = filename.replace(/\.json$/, '');
      const full = readForList(id);
      return {
        id,
        serverName: full.serverName,
        suggestedSlug: full.suggestedSlug,
        category: full.category,
        transport: full.transport,
        submitterEmail: full.submitterEmail,
        submitterName: full.submitterName,
        submittedAt: full.submittedAt,
        reviewStatus: full.reviewStatus || 'pending',
        approvedSlug: full.approvedSlug || null,
        toolCount: Array.isArray(full.tools) ? full.tools.length : 0,
        ...testAccountListFields(full.testAccount),
        reviewNote: full.reviewNote || null,
        feedbackSentAt: full.feedbackSentAt || null,
        kind: full.kind || 'mcp',
        checkLabel: LABELS[full.check?.label]?.text || '',
        sourceSafetyHigh: Number(full.sourceSafety?.highCount || 0),
        sourceSafetyMedium: Number(full.sourceSafety?.mediumCount || 0),
        review: reviewSummary(full),
      };
    })
    .sort((a, b) => new Date(b.submittedAt || 0) - new Date(a.submittedAt || 0));

  if (!status || status === 'all') return items;
  // Default "pending" queue keeps items awaiting action, including those we asked for more info.
  if (status === 'pending') {
    return items.filter((s) => s.reviewStatus === 'pending' || s.reviewStatus === 'changes_requested');
  }
  return items.filter((s) => s.reviewStatus === status);
}

function submissionToManualServer(sub, overrides = {}) {
  const transport = overrides.transport || sub.transport || 'unknown';
  const primaryUrl = overrides.primaryUrl || sub.primaryUrl || '';
  const slug = slugify(overrides.slug || sub.suggestedSlug || sub.serverName);

  const tools =
    Array.isArray(overrides.tools) && overrides.tools.length
      ? overrides.tools
      : Array.isArray(sub.tools) && sub.tools.length
        ? sub.tools
        : parseToolsFromText(sub.toolsFormatted);

  const server = {
    name: overrides.serverName || sub.serverName,
    slug,
    category: overrides.category || sub.category || 'Dev Tools',
    description: overrides.description || sub.description || '',
    official:
      overrides.official !== undefined ? Boolean(overrides.official) : Boolean(sub.official),
    transport,
    icon: overrides.icon || 'globe',
    featured: Boolean(overrides.featured),
    github_url: overrides.githubUrl || sub.githubUrl || undefined,
    docs_url: overrides.docsUrl || sub.docsUrl || undefined,
    stars: parseInt(overrides.stars ?? sub.stars ?? '0', 10) || 0,
    tools,
  };

  if (transport === 'http' || transport === 'sse') {
    server.mcp_endpoint = overrides.mcpEndpoint || primaryUrl || undefined;
  }
  if (overrides.installCommand || sub.install_command) {
    server.install_command = overrides.installCommand || sub.install_command;
  } else if (transport === 'stdio' && primaryUrl && !primaryUrl.startsWith('http')) {
    server.install_command = primaryUrl;
  }

  // The label describes the tool list we checked. It does not go with another one.
  if (LABELS[sub.check?.label] && sameTools(tools, sub.tools)) server.listing_check = { label: sub.check.label, at: sub.check.at };

  const ownerUserId = overrides.ownerUserId ?? sub.submitterUserId;
  if (ownerUserId) {
    server.owner_user_id = ownerUserId;
  }

  for (const key of Object.keys(server)) {
    if (server[key] === undefined || server[key] === '') delete server[key];
  }

  return server;
}

function upsertManualServer(server) {
  const manual = readManualFile();
  const idx = manual.servers.findIndex((s) => s.slug === server.slug);
  const isNew = idx < 0;
  if (idx >= 0) {
    const merged = { ...manual.servers[idx], ...server };
    if (!server.hidden) delete merged.hidden;
    // pricing: null clears; undefined (omitted) keeps previous
    if (server.pricing === null) delete merged.pricing;
    if (server.listing_check === null) delete merged.listing_check;
    if (server.pricing === undefined && manual.servers[idx].pricing) {
      merged.pricing = manual.servers[idx].pricing;
    }
    manual.servers[idx] = merged;
  } else {
    if (server.pricing === null) delete server.pricing;
    if (server.listing_check === null) delete server.listing_check;
    manual.servers.unshift(server);
  }
  writeManualFile(manual);
  if (isNew && !server.hidden) {
    const { recordMcpServerAdded } = require('./mcpCatalogChangelogService');
    recordMcpServerAdded(server, 'manual');
  }
}

function readPinnedFile() {
  if (!fs.existsSync(PINNED_PATH)) return { slugs: [] };
  const pinned = JSON.parse(fs.readFileSync(PINNED_PATH, 'utf8'));
  if (!Array.isArray(pinned.slugs)) pinned.slugs = [];
  return pinned;
}

function writePinnedFile(pinned) {
  fs.writeFileSync(PINNED_PATH, `${JSON.stringify(pinned, null, 2)}\n`, 'utf8');
  clearMcpCache();
}

function isPinnedToTop100(slug) {
  return readPinnedFile().slugs.includes(slug);
}

function findManualServer(slug) {
  return readManualFile().servers.find((s) => s.slug === slug) || null;
}

function removeManualServerBySlug(slug) {
  const manual = readManualFile();
  const next = manual.servers.filter((s) => s.slug !== slug);
  if (next.length === manual.servers.length) return false;
  manual.servers = next;
  writeManualFile(manual);
  return true;
}

function renamePinnedSlug(oldSlug, newSlug) {
  const pinned = readPinnedFile();
  const idx = pinned.slugs.indexOf(oldSlug);
  if (idx < 0) return;
  pinned.slugs[idx] = newSlug;
  writePinnedFile(pinned);
}

function isSlugTaken(slug, exceptSlug = null) {
  if (exceptSlug && slug === exceptSlug) return false;
  const manual = findManualServer(slug);
  if (manual && !manual.hidden) return true;
  return Boolean(findMcpServerBySlug(slug));
}

function reclaimHiddenSlug(slug) {
  const manual = findManualServer(slug);
  if (manual?.hidden) {
    removeManualServerBySlug(slug);
    return true;
  }
  return false;
}

function catalogServerToEditPayload(server) {
  const manual = findManualServer(server.slug);
  const pricing = server.pricing || manual?.pricing || null;
  return {
    slug: server.slug,
    originalSlug: server.slug,
    serverName: server.name,
    description: server.description || '',
    category: server.category || 'Dev Tools',
    transport: server.transport || 'unknown',
    mcpEndpoint: server.mcp_endpoint || server.deployment_url || '',
    installCommand: server.install_command || '',
    githubUrl: server.github_url || '',
    docsUrl: server.docs_url || '',
    stars: server.stars || 0,
    official: Boolean(server.official),
    featured: Boolean(server.featured),
    icon: server.icon || 'globe',
    tools: server.tools || [],
    toolsOptional: !server.tools?.length,
    pricing: pricing || null,
    pricingModel: pricing?.model || '',
    pricingSummary: pricing?.summary || '',
    pricingStartingPrice: pricing?.starting_price || '',
    pricingUrl: pricing?.url || '',
    inManual: Boolean(manual),
    catalogSource: manual ? 'manual' : server.source || 'catalog',
    inTop100: isInTop100(server.slug),
    pinnedToTop100: isPinnedToTop100(server.slug),
    pageUrl: `/mcp/${server.slug}`,
  };
}

function editBodyToManualServer(body) {
  const { pricingFromEditBody } = require('./mcpPricing');
  const server = submissionToManualServer(
    { tools: [] },
    {
      serverName: body.serverName,
      slug: body.slug,
      description: body.description,
      category: body.category,
      transport: body.transport,
      mcpEndpoint: body.mcpEndpoint,
      installCommand: body.installCommand,
      githubUrl: body.githubUrl,
      docsUrl: body.docsUrl,
      stars: body.stars,
      official: body.official,
      featured: body.featured,
      icon: body.icon,
      tools: body.tools,
    },
  );

  const pricing = pricingFromEditBody(body);
  if (pricing === null) {
    // explicit clear — leave unset so upsert can delete
    server.pricing = null;
  } else if (pricing) {
    server.pricing = pricing;
  }
  return server;
}

/** `existing` is the listing before an edit. When it has no tools, because no source names them, other fields can still change. */
function validateManualServer(server, existing = null) {
  if (!server.name || !server.slug || !server.description) {
    throw new Error('Server name, slug, and description are required');
  }
  const hadNone = existing && !existing.tools?.length;
  if (!server.tools?.length && !hadNone && !WITHOUT_TOOLS.has(server.listing_check?.label)) {
    throw new Error('At least one tool is required');
  }
  const categories = [...getMcpCategories(), 'Other'];
  if (!categories.includes(server.category)) {
    throw new Error('Invalid category');
  }
}

function searchCatalogServers(query, limit = 50) {
  const q = String(query || '').trim().toLowerCase();
  const manualSlugs = new Set(readManualFile().servers.filter((s) => !s.hidden).map((s) => s.slug));
  let servers = getAllMcpServers();

  if (q) {
    servers = servers.filter(
      (s) =>
        s.slug.includes(q) ||
        (s.name || '').toLowerCase().includes(q) ||
        (s.description || '').toLowerCase().includes(q),
    );
  }

  return servers.slice(0, limit).map((s) => ({
    slug: s.slug,
    name: s.name,
    category: s.category || '',
    transport: s.transport || '',
    toolCount: s.tools?.length || 0,
    source: manualSlugs.has(s.slug) ? 'manual' : s.source || 'catalog',
    inTop100: isInTop100(s.slug),
    pageUrl: `/mcp/${s.slug}`,
  }));
}

/** Every slug that leads to a listing, with what is needed to recognize the registry's row for it. */
function collectOldSlugs(slug, newSlug = slug) {
  const known = findManualServer(slug)?.previous_slugs || [];
  const listing = findMcpServerBySlug(slug);
  const add = getOldSlugs(slug).filter((old) => !known.some((entry) => entry.slug === old));
  if (newSlug !== slug) add.push(slug);
  return [...known, ...add.map((old) => describeOldSlug(old, listing))].filter((entry) => entry.slug !== newSlug);
}

/** Call before saving, while the listing still has its old address. */
function noteAddressChange(existing, server) {
  const known = findManualServer(existing.slug)?.address_change;
  const before = listingAddress(existing);
  // Saving keeps the stored address when the field is empty, except in a row under a new slug.
  const after = listingAddress(server) || (server.slug === existing.slug ? before : '');
  const change = nextAddressChange(known, before, after);
  if (change || known) server.address_change = change;
}

/** An approval or a direct add can name a slug that is already listed, with another address. */
function addOrReplaceServer(server) {
  const existing = findMcpServerBySlug(server.slug);
  if (existing?.slug === server.slug) noteAddressChange(existing, server);
  upsertManualServer(server);
}

/** Names that were already there do not stop somebody from fixing another field. */
function assertPlainToolNames(tools, before) {
  const known = new Set(oddToolNames(before));
  const odd = oddToolNames(tools).find((name) => !known.has(name));
  if (odd === undefined) return;
  const shown = odd.length > 60 ? `${odd.slice(0, 60)}…` : odd;
  throw new Error(`"${shown}" does not look like one tool name. Put each tool on its own line as "name — description". A name has no spaces and at most ${MAX_NAME} characters.`);
}

function updateCatalogServer(requestedSlug, body = {}) {
  const existing = findMcpServerBySlug(requestedSlug);
  if (!existing) throw new Error('Server not found in catalog');
  // The request can use an old slug that leads to this listing.
  const originalSlug = existing.slug;

  const server = editBodyToManualServer(body);
  const oldCheck = existing.listing_check;
  if (oldCheck && sameTools(server.tools, existing.tools)) server.listing_check = oldCheck;
  validateManualServer(server, existing);
  assertPlainToolNames(server.tools, existing.tools);
  if (oldCheck && !server.listing_check) server.listing_check = null; // the tools changed, so the label no longer fits

  const newSlug = server.slug;
  const manualRow = findManualServer(originalSlug);
  // Written down before the edit: with a new address, nothing else would show the connection.
  const previousSlugs = collectOldSlugs(originalSlug, newSlug);
  if (previousSlugs.length) server.previous_slugs = previousSlugs;
  noteAddressChange(existing, server);

  if (newSlug !== originalSlug) {
    // Its own old slug is free to use again, unless a row that this listing replaced is stored there.
    const stored = findManualServer(newSlug);
    const ownOldSlug = findMcpServerBySlug(newSlug)?.slug === originalSlug && (!stored || stored.hidden);
    if (isSlugTaken(newSlug) && !ownOldSlug) {
      throw new Error('Another server already uses that slug');
    }
    if (manualRow?.owner_user_id && !server.owner_user_id) server.owner_user_id = manualRow.owner_user_id;
    reclaimHiddenSlug(newSlug);
    // A hidden row stays under the old slug. It keeps the registry's copy away, and tells a
    // deploy that the row in git was renamed on the server.
    removeManualServerBySlug(originalSlug);
    upsertManualServer({
      slug: originalSlug,
      hidden: true,
      name: existing.name,
      category: existing.category || 'Dev Tools',
      description: existing.description || '',
      transport: 'unknown',
      tools: [],
    });
    renamePinnedSlug(originalSlug, newSlug);
  }

  upsertManualServer(server);
  // Also after a rename: the listing can get its old slug back, or git can take over the new one.
  if (manualRow) {
    const edited = noteEdits(manualRow, findManualServer(newSlug));
    if (edited || manualRow.edited) upsertManualServer({ slug: newSlug, edited });
  }
  syncTop100Pin(newSlug, Boolean(body.pinToTop100));

  return { server, slug: newSlug, pageUrl: `/mcp/${newSlug}` };
}

function pinToTop100(slug) {
  const pinned = readPinnedFile();
  if (!pinned.slugs.includes(slug)) {
    pinned.slugs.unshift(slug);
    writePinnedFile(pinned);
  }
}

function unpinFromTop100(slug) {
  const pinned = readPinnedFile();
  const next = pinned.slugs.filter((s) => s !== slug);
  if (next.length === pinned.slugs.length) return;
  pinned.slugs = next;
  writePinnedFile(pinned);
}

function syncTop100Pin(slug, shouldPin) {
  if (shouldPin) pinToTop100(slug);
  else unpinFromTop100(slug);
}

function markSubmission(id, status, meta = {}) {
  const sub = readSubmissionFile(id);
  if (!sub) throw new Error('Submission not found');
  const { filePath, ...data } = sub;
  data.reviewStatus = status;
  data.reviewedAt = new Date().toISOString();
  if (meta.approvedSlug) data.approvedSlug = meta.approvedSlug;
  if (meta.reviewedBy) data.reviewedBy = meta.reviewedBy;
  if (meta.note !== undefined) data.reviewNote = meta.note;
  if (meta.feedbackSentAt) data.feedbackSentAt = meta.feedbackSentAt;
  fs.writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
  submitTest.recordDecision(id, status).catch(() => {});
}

/** The new submit flow asks for the newsletter with a box. Without the tick nobody is subscribed. */
const wantsNewsletter = (sub) => sub.variant !== 'b' || sub.newsletterOptIn === true;

/** A website from the new submit flow: publishes the scan that the reviewer saw. */
async function approveWebsite(id, sub, body, reviewedBy) {
  const { getScan } = require('./webmcp/scanStore');
  const { publishScannedSite } = require('./webmcp/catalogPublisher');
  const scan = sub.scanId ? await getScan(sub.scanId) : null;
  if (!scan?.result?.tools?.length) throw new Error('There is no scan with tools for this website. Scan it again, or ask the owner.');
  const reviewed = { name: body.serverName || sub.serverName, description: body.description || sub.description, category: body.category || sub.category, check: sub.check };
  const result = publishScannedSite({ scanResult: scan.result, scorecard: scan.scorecard, clearCache: require('./webmcpDirectoryService').clearWebmcpCache, reviewed });
  if (!result.published) throw new Error('The website could not be published');
  const pageUrl = `/webmcp/sites/${encodeURIComponent(result.host)}`;
  const wasAlreadyApproved = sub.reviewStatus === 'approved';
  markSubmission(id, 'approved', { approvedSlug: result.host, reviewedBy });
  if (sub.submitterEmail && wantsNewsletter(sub)) await subscribeAfterApproval(sub.submitterEmail);
  let emailSent = false;
  let emailError = null;
  if (!wasAlreadyApproved && sub.submitterEmail) {
    const { sendWebmcpScanReportEmail } = require('../emailService');
    const base = 'https://www.influzer.ai';
    try {
      const mail = await sendWebmcpScanReportEmail({ to: sub.submitterEmail, host: result.host, url: scan.result.canonical_url, scorecard: scan.scorecard, result: scan.result, published: true, directoryUrl: `${base}${pageUrl}`, scanUrl: `${base}${pageUrl}`, demoUrl: `${base}/webmcp/demo` });
      emailSent = mail?.success !== false;
      if (!emailSent) emailError = mail.reason;
    } catch (err) {
      emailError = err.message || 'Failed to send approval email';
    }
  }
  return { server: { name: reviewed.name, slug: result.host }, slug: null, pageUrl, emailSent, emailError, sourceSafety: scanListingText({ tools: scan.result.tools }) };
}

async function subscribeAfterApproval(email) {
  try {
    const { subscribeToNewsletter } = require('./newsletterService');
    await subscribeToNewsletter(email, 'mcp-submit-approved', 'admin-approve');
  } catch (err) {
    console.error('Newsletter subscribe on MCP approve failed:', err.message);
  }
}

/** Someone who made an account with the same verified address after submitting can edit the listing. */
async function accountOf(sub) {
  if (sub.variant !== 'b' || sub.submitterUserId || !sub.submitterEmail) return undefined;
  try {
    const db = await require('../database').getDatabase();
    const user = await db.getUserByEmail(sub.submitterEmail);
    return user?.email_verified && !user.is_blocked ? user.id : undefined;
  } catch {
    return undefined;
  }
}

async function approveSubmission(id, body = {}, reviewedBy = '') {
  const sub = readSubmissionFile(id);
  if (!sub) throw new Error('Submission not found');
  if (sub.kind === 'webmcp') return approveWebsite(id, sub, body, reviewedBy);

  const wasAlreadyApproved = sub.reviewStatus === 'approved';
  const server = submissionToManualServer(sub, { ...body, ownerUserId: await accountOf(sub) });
  validateManualServer(server);
  const taken = findMcpServerBySlug(server.slug);
  if (taken?.slug === server.slug) {
    // The new flow sends the owner of a listed server to that listing. So the same slug means another server,
    // unless this submission made that listing.
    if (sub.variant === 'b' && !(wasAlreadyApproved && sub.approvedSlug === server.slug)) throw new Error('Another listing uses this slug. Choose another one.');
    if (taken.owner_user_id && server.owner_user_id && taken.owner_user_id !== server.owner_user_id) throw new Error('This slug belongs to a listing of another account. Choose another one.');
  }
  server.tools = sanitizeTools(server.tools);

  const sourceSafety = scanListingText({
    description: server.description,
    tools: server.tools,
  });

  server.listing_check ??= null; // an older label belongs to the tool list that this one replaces
  addOrReplaceServer(server);
  // Written down, because the registry can drop the older row that shows the connection.
  const previousSlugs = collectOldSlugs(server.slug);
  if (previousSlugs.length) upsertManualServer({ slug: server.slug, previous_slugs: previousSlugs });
  syncTop100Pin(server.slug, Boolean(body.pinToTop100));

  const pageUrl = `/mcp/${server.slug}`;

  markSubmission(id, 'approved', {
    approvedSlug: server.slug,
    reviewedBy,
  });

  if (sub.submitterEmail && wantsNewsletter(sub)) await subscribeAfterApproval(sub.submitterEmail);

  let emailSent = false;
  let emailError = null;
  if (!wasAlreadyApproved && sub.submitterEmail) {
    try {
      await sendMcpApprovalEmail({ submission: sub, server, pageUrl });
      emailSent = true;
    } catch (err) {
      emailError = err.message || 'Failed to send approval email';
      console.error('MCP approval notification failed:', emailError);
    }
  }

  return { server, slug: server.slug, pageUrl, emailSent, emailError, sourceSafety };
}

/** @param {{ reviewDeps?: object }} [options] reviewDeps replaces the network of the review checks in tests */
function registerMcpCatalogAdminRoutes(app, requireAdmin, { reviewDeps } = {}) {
  if (typeof requireAdmin !== 'function') {
    throw new Error('registerMcpCatalogAdminRoutes requires requireAdmin middleware');
  }

  app.get('/admin/api/mcp/submissions', requireAuth, requireAdmin, (req, res) => {
    try {
      const status = String(req.query.status || 'pending');
      res.json({ submissions: listSubmissions({ status }) });
    } catch (err) {
      console.error('MCP submissions list error:', err);
      res.status(500).json({ error: 'Failed to list submissions' });
    }
  });

  app.get('/admin/api/mcp/submissions/:id', requireAuth, requireAdmin, async (req, res) => {
    try {
      const sub = readSubmissionFile(req.params.id);
      if (!sub) return res.status(404).json({ error: 'Submission not found' });
      submitTest.reviewOpened(sub.id).catch(() => {});
      const website = sub.kind === 'webmcp';
      const preview = submissionToManualServer(sub, sub.approvedSlug ? { slug: sub.approvedSlug } : {});
      const sourceSafety =
        sub.sourceSafety && Array.isArray(sub.sourceSafety.findings)
          ? sub.sourceSafety
          : scanListingText({
              description: sub.description,
              setupInstructions: sub.setupInstructions,
              additionalNotes: sub.additionalNotes,
              tools: preview.tools || sub.tools,
            });
      res.json({
        submission: redactSubmission(sub),
        review: storedReview(sub),
        preview,
        sourceSafety,
        categories: website ? require('./submitFlow/submit').siteCategories() : [...getMcpCategories(), 'Other'],
        checkLabel: LABELS[sub.check?.label]?.text || '',
        toolsOptional: WITHOUT_TOOLS.has(sub.check?.label),
        ownerAccount: website ? null : (await accountOf(sub)) || null,
        alreadyInCatalog: !website && Boolean(findMcpServerBySlug(preview.slug)),
      });
    } catch (err) {
      console.error('MCP submission detail error:', err);
      res.status(500).json({ error: 'Failed to load submission' });
    }
  });

  app.post('/admin/api/mcp/submissions/:id/approve', requireAuth, requireAdmin, async (req, res) => {
    try {
      const result = await approveSubmission(
        req.params.id,
        req.body || {},
        req.user?.email || req.user?.name || 'admin',
      );
      const slug = result.slug || result.server?.slug;
      const website = result.slug === null; // Sponsored and recipes are for MCP servers
      let message = `Added ${result.server.name} to the catalog`;
      if (result.emailSent) {
        message +=
          website ? '. Scan report sent to submitter.' : '. Approval email sent to submitter (includes Sponsored placement + Share a recipe CTAs).';
      } else if (result.emailError) {
        message += `. Warning: approval email failed (${result.emailError}).`;
      }
      res.json({
        success: true,
        message,
        nextSteps: slug && !website
          ? {
              promoteUrl: `/mcp/promote?slug=${encodeURIComponent(slug)}`,
              recipeUrl: `/recipes/new?server=${encodeURIComponent(slug)}`,
              listingUrl: result.pageUrl,
            }
          : null,
        ...result,
      });
    } catch (err) {
      console.error('MCP approve error:', err);
      res.status(400).json({ error: err.message || 'Failed to approve submission' });
    }
  });

  app.post('/admin/api/mcp/submissions/:id/request-changes', requireAuth, requireAdmin, async (req, res) => {
    try {
      const sub = readSubmissionFile(req.params.id);
      if (!sub) throw new Error('Submission not found');
      if (sub.reviewStatus === 'approved') {
        throw new Error('This submission is already approved');
      }
      if (sub.reviewStatus === 'dismissed') {
        throw new Error('This submission was dismissed — reopen is not supported; ask them to resubmit');
      }

      const note = String(req.body?.note || '').trim();
      if (!note) {
        throw new Error('Write a message for the submitter (e.g. ask them to add tools)');
      }

      await sendMcpFeedbackEmail({ submission: sub, note });

      markSubmission(req.params.id, 'changes_requested', {
        reviewedBy: req.user?.email || 'admin',
        note,
        feedbackSentAt: new Date().toISOString(),
      });

      res.json({
        success: true,
        message: 'Message sent. Submission stays in the pending queue until you approve or dismiss it.',
        emailSent: true,
      });
    } catch (err) {
      console.error('MCP request-changes error:', err);
      res.status(400).json({ error: err.message || 'Failed to send feedback' });
    }
  });

  app.post('/admin/api/mcp/submissions/:id/dismiss', requireAuth, requireAdmin, (req, res) => {
    try {
      markSubmission(req.params.id, 'dismissed', {
        reviewedBy: req.user?.email || 'admin',
        note: String(req.body?.note || '').trim(),
      });
      res.json({ success: true, message: 'Submission dismissed (removed from pending queue)' });
    } catch (err) {
      console.error('MCP dismiss error:', err);
      res.status(400).json({ error: err.message || 'Failed to dismiss submission' });
    }
  });

  // Looks at the addresses for the reviewer. It decides nothing and sends nothing to the submitter.
  app.post('/admin/api/mcp/submissions/:id/check', requireAuth, requireAdmin, async (req, res) => {
    try {
      const result = await checkSubmission(req.params.id, req.body || {}, reviewDeps);
      if (!result) return res.status(404).json({ error: 'Submission not found' });
      return res.json({ success: true, ...result });
    } catch (err) {
      console.error('MCP review check error:', err.message); // the error itself can hold an address with a key
      return res.status(500).json({ error: 'The checks could not be finished. Nothing was changed.' });
    }
  });

  // A website from the new submit flow whose scan failed or found nothing. The reviewer can try again.
  app.post('/admin/api/mcp/submissions/:id/rescan', requireAuth, requireAdmin, async (req, res) => {
    try {
      const sub = readSubmissionFile(req.params.id);
      if (sub?.kind !== 'webmcp' || !sub.siteUrl) return res.status(404).json({ error: 'This is not a website submission' });
      const { startReviewScan, getScan } = require('./webmcp/scanService');
      const scanId = await startReviewScan({ url: sub.siteUrl, ip: 'admin' });
      const until = Date.now() + 150000;
      let scan;
      do {
        await new Promise((resolve) => { setTimeout(resolve, 1500); });
        scan = await getScan(scanId);
      } while (!['completed', 'failed'].includes(scan?.status) && Date.now() < until);
      const tools = (scan?.result?.tools || []).map((tool) => ({ name: tool.name, description: tool.description || '' }));
      if (!tools.length) return res.status(422).json({ error: 'The scan found no tools on this website.' });
      const { filePath, id, ...data } = readSubmissionFile(req.params.id);
      fs.writeFileSync(filePath, `${JSON.stringify({ ...data, scanId, tools, sourceSafety: scanListingText({ description: data.description, tools }), check: { label: 'scanned', at: new Date().toISOString().slice(0, 10) } }, null, 2)}\n`, 'utf8');
      return res.json({ success: true, id, toolCount: tools.length });
    } catch (err) {
      return res.status(err.code === 'BUSY' ? 503 : 400).json({ error: err.code === 'BUSY' ? 'Another scan is running. Try again in a minute.' : 'The scan could not start.' });
    }
  });

  app.get('/admin/api/mcp/probe-mailbox', requireAuth, requireAdmin, (req, res) => {
    const status = probeMailboxStatus();
    res.set('Cache-Control', 'no-store');
    res.json({ configured: status.configured, email: status.email });
  });

  app.post('/admin/api/mcp/probe-mailbox/check', requireAuth, requireAdmin, async (req, res) => {
    const status = probeMailboxStatus();
    if (!status.configured) {
      return res.status(400).json({
        ok: false,
        error: 'Set MCP_PROBE_ACCOUNT_EMAIL and MCP_PROBE_GMAIL_APP_PASSWORD on the server.',
      });
    }
    try {
      await readProbeInbox({
        email: status.email,
        password: process.env.MCP_PROBE_GMAIL_APP_PASSWORD,
        since: new Date(),
      });
      res.set('Cache-Control', 'no-store');
      res.json({ ok: true, email: status.email });
    } catch (err) {
      res.status(400).json({ ok: false, error: err.message || 'Probe mailbox check failed' });
    }
  });

  app.get('/admin/api/mcp/submissions/:id/test-credential', requireAuth, requireAdmin, (req, res) => {
    try {
      const sub = readSubmissionFile(req.params.id);
      if (!sub) return res.status(404).json({ error: 'Submission not found' });
      const account = sub.testAccount;
      if (!account?.secret) return res.status(404).json({ error: 'No test credential on this submission' });
      res.set('Cache-Control', 'no-store');
      res.json({
        kind: account.kind || '',
        label: account.label || '',
        loginUrl: account.loginUrl || '',
        notes: account.notes || '',
        secret: account.secret,
      });
    } catch (err) {
      console.error('MCP test credential error:', err);
      res.status(500).json({ error: 'Failed to load test credential' });
    }
  });

  app.post('/admin/api/mcp/probe-tools', requireAuth, requireAdmin, async (req, res) => {
    try {
      const endpoint = String(req.body?.endpoint || '').trim();
      if (!endpoint || !/^https?:\/\//i.test(endpoint)) {
        return res.status(400).json({
          error: 'Enter a valid http(s) MCP endpoint URL first (remote servers only).',
        });
      }

      let safeEndpoint;
      try {
        const safe = await assertSafePublicUrl(endpoint, {
          allowHttp: process.env.NODE_ENV !== 'production',
        });
        safeEndpoint = safe.href;
      } catch (err) {
        return res.status(400).json({
          error: err.message || 'URL is not allowed for probing.',
        });
      }

      const submissionId = String(req.body?.submissionId || '').trim();
      let submission = null;
      if (submissionId) {
        submission = readSubmissionFile(submissionId);
        if (!submission) return res.status(404).json({ error: 'Submission not found' });
      }

      const probeOpts = {
        timeoutMs: Number(process.env.MCP_ADMIN_PROBE_TIMEOUT_MS) || 20000,
      };
      const allowHttp = process.env.NODE_ENV !== 'production';
      const probed = await probeEndpointForTools({
        endpoint: safeEndpoint,
        submission,
        timeoutMs: probeOpts.timeoutMs,
        accountsPath: DEFAULT_ACCOUNTS_PATH,
        fetchLive: (url, opts) => fetchLiveMcpTools(url, opts),
        assertUrl: async (url) => {
          const safe = await assertSafePublicUrl(url, { allowHttp });
          return safe.href;
        },
      });
      const live = probed.live;
      const authAttempt = probed.authAttempt;

      if (live.status === 'ok' || live.status === 'ok_empty') {
        const tools = sanitizeTools(live.tools || []);
        const sourceSafety = scanListingText({ tools });
        const poisonNote =
          sourceSafety.highCount > 0
            ? ` Source-safety flagged ${sourceSafety.highCount} high finding(s) in tool text — review before publishing.`
            : '';
        return res.json({
          success: true,
          status: live.status,
          tools,
          toolCount: tools.length,
          serverInfo: live.serverInfo || null,
          endpoint: safeEndpoint,
          sourceSafety,
          authAttempt,
          message:
            (live.status === 'ok_empty'
              ? 'Endpoint responded but returned 0 tools.'
              : `Loaded ${tools.length} tool(s) from the live endpoint.`) + poisonNote,
        });
      }

      const statusCode =
        live.status === 'auth_required' ? 401 : live.status === 'unreachable' ? 502 : 400;
      const authNote = authAttempt?.reason ? ` ${authAttempt.reason}` : '';
      const payload = {
        error:
          (live.reason ||
            (live.status === 'auth_required'
              ? 'Endpoint requires authentication — paste tools manually or use a public URL.'
              : `Could not load tools (${live.status})`)) + authNote,
        status: live.status,
        tools: [],
        endpoint: safeEndpoint,
        httpStatus: live.httpStatus || null,
        authAttempt,
      };

      const guessed = suggestApiMcpUrl(safeEndpoint);
      if (guessed && guessed !== safeEndpoint && live.status === 'error') {
        try {
          const altSafe = await assertSafePublicUrl(guessed, {
            allowHttp: process.env.NODE_ENV !== 'production',
          });
          const alt = await fetchLiveMcpTools(altSafe.href, probeOpts);
          if (alt.status === 'ok' || alt.status === 'ok_empty' || alt.status === 'auth_required') {
            payload.suggestedEndpoint = altSafe.href;
            payload.suggestedStatus = alt.status;
            payload.error = `${payload.error} Try ${altSafe.href} instead.`;
          }
        } catch {
          /* keep original error */
        }
      }

      return res.status(statusCode).json(payload);
    } catch (err) {
      console.error('MCP probe-tools error:', err);
      res.status(500).json({ error: clientErrorMessage(err, 'Failed to probe MCP endpoint') });
    }
  });

  app.post('/admin/api/mcp/servers', requireAuth, requireAdmin, (req, res) => {
    try {
      const server = submissionToManualServer({ tools: [] }, req.body || {});
      validateManualServer(server);
      server.listing_check ??= null; // these tools were typed here, so an older label is not about them
      addOrReplaceServer(server);
      syncTop100Pin(server.slug, Boolean(req.body.pinToTop100));
      res.json({
        success: true,
        slug: server.slug,
        pageUrl: `/mcp/${server.slug}`,
      });
    } catch (err) {
      console.error('MCP direct add error:', err);
      res.status(400).json({ error: err.message || 'Failed to add server' });
    }
  });

  app.get('/admin/api/mcp/catalog', requireAuth, requireAdmin, (req, res) => {
    try {
      const q = String(req.query.q || '').trim();
      const limit = Math.min(parseInt(req.query.limit || '50', 10) || 50, 100);
      if (!q) {
        return res.json({ servers: [], message: 'Enter a search query' });
      }
      res.json({ servers: searchCatalogServers(q, limit) });
    } catch (err) {
      console.error('MCP catalog search error:', err);
      res.status(500).json({ error: 'Failed to search catalog' });
    }
  });

  app.get('/admin/api/mcp/catalog/:slug', requireAuth, requireAdmin, (req, res) => {
    try {
      const server = findMcpServerBySlug(req.params.slug);
      if (!server) return res.status(404).json({ error: 'Server not found in catalog' });
      res.json({
        server: catalogServerToEditPayload(server),
        categories: [...getMcpCategories(), 'Other'],
      });
    } catch (err) {
      console.error('MCP catalog detail error:', err);
      res.status(500).json({ error: 'Failed to load catalog server' });
    }
  });

  app.put('/admin/api/mcp/catalog/:slug', requireAuth, requireAdmin, (req, res) => {
    try {
      const result = updateCatalogServer(req.params.slug, req.body || {});
      res.json({
        success: true,
        message: `Updated ${result.server.name} in the catalog`,
        ...result,
      });
    } catch (err) {
      console.error('MCP catalog update error:', err);
      res.status(400).json({ error: err.message || 'Failed to update catalog server' });
    }
  });
}

module.exports = {
  registerMcpCatalogAdminRoutes,
  listSubmissions,
  checkSubmission,
  submissionToManualServer,
  upsertManualServer,
  approveSubmission,
  searchCatalogServers,
  updateCatalogServer,
  isPinnedToTop100,
  catalogServerToEditPayload,
  findManualServer,
  validateManualServer,
  editBodyToManualServer,
  parseToolsFromText,
};
