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
} = require('./mcpDirectoryService');
const { sendMcpApprovalEmail, sendMcpFeedbackEmail } = require('../emailService');
const {
  fetchLiveMcpTools,
  suggestApiMcpUrl,
} = require('../scripts/utils/mcp-live-client');
const { assertSafePublicUrl } = require('./webmcp/ssrf');
const { scanListingText } = require('./mcpSourceSafety');
const { sanitizeTools, sanitizeListingText, publicListingText } = require('./mcpListingSanitizer');
const { detectListingRisk } = require('./mcpInjectionDetector');
const {
  recordApproval,
  upsertSafety,
  getCachedSafety,
  ensureListingSafetyReady,
  clearListingRisk,
  isListingHeld,
} = require('./mcpListingSafetyDb');
const { redactSubmission, testAccountListFields } = require('./mcpSubmissionService');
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
  clearMcpCache();
}

function readSubmissionFile(id) {
  const safeId = path.basename(String(id));
  const filePath = path.join(SUBMISSIONS_DIR, `${safeId}.json`);
  if (!fs.existsSync(filePath)) return null;
  const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  return { id: safeId, filePath, ...raw };
}

function listSubmissions({ status } = {}) {
  ensureSubmissionsDir();
  const items = fs
    .readdirSync(SUBMISSIONS_DIR)
    .filter((f) => f.endsWith('.json'))
    .map((filename) => {
      const id = filename.replace(/\.json$/, '');
      const full = readSubmissionFile(id);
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
        sourceSafetyHigh: Number(full.sourceSafety?.highCount || 0),
        sourceSafetyMedium: Number(full.sourceSafety?.mediumCount || 0),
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

function parseToolsFromText(raw) {
  if (!raw || typeof raw !== 'string') return [];
  return raw
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const sep = line.includes(' — ') ? ' — ' : line.includes(' - ') ? ' - ' : null;
      if (sep) {
        const [name, ...rest] = line.split(sep);
        return { name: name.trim(), description: rest.join(sep).trim() };
      }
      return { name: line, description: '' };
    });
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
    website: overrides.businessUrl || sub.businessUrl || undefined,
    use_case: sanitizeListingText(overrides.useCase || sub.useCase || '', 'short_description') || undefined,
    stars:
      sub.github && sub.github.status === 'observed' && sub.github.stars != null
        ? Number(sub.github.stars)
        : parseInt(overrides.stars ?? sub.stars ?? '0', 10) || 0,
    tools,
  };
  if (sub.github && sub.github.status === 'observed') {
    server.github_profile = {
      status: 'observed',
      source: 'github_api',
      repo: sub.github.repo || null,
      stars: sub.github.stars,
      forks: sub.github.forks,
      open_issues: sub.github.open_issues,
      contributors: sub.github.contributors,
      license: sub.github.license,
      last_push: sub.github.last_push,
      observed_at: sub.github.observed_at || null,
    };
    if (sub.github.contributors != null) server.contributors = sub.github.contributors;
  }
  if (sub.pricing && (sub.pricing.status === 'claimed' || sub.pricing.summary || sub.pricing.model)) {
    server.pricing = {
      model: sub.pricing.model,
      summary: sub.pricing.summary,
      starting_price: sub.pricing.starting_price,
      url: sub.pricing.url,
      status: 'claimed',
    };
  }

  if (transport === 'http' || transport === 'sse') {
    server.mcp_endpoint = overrides.mcpEndpoint || primaryUrl || undefined;
  }
  if (overrides.installCommand || sub.install_command) {
    server.install_command = overrides.installCommand || sub.install_command;
  } else if (transport === 'stdio' && primaryUrl && !primaryUrl.startsWith('http')) {
    server.install_command = primaryUrl;
  }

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
    if (server.pricing === undefined && manual.servers[idx].pricing) {
      merged.pricing = manual.servers[idx].pricing;
    }
    manual.servers[idx] = merged;
  } else {
    if (server.pricing === null) delete server.pricing;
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

function validateManualServer(server) {
  if (!server.name || !server.slug || !server.description) {
    throw new Error('Server name, slug, and description are required');
  }
  if (!server.tools?.length) {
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

function updateCatalogServer(originalSlug, body = {}) {
  const existing = findMcpServerBySlug(originalSlug);
  if (!existing) throw new Error('Server not found in catalog');

  const server = editBodyToManualServer(body);
  validateManualServer(server);

  const newSlug = server.slug;
  if (newSlug !== originalSlug) {
    if (isSlugTaken(newSlug)) {
      throw new Error('Another server already uses that slug');
    }
    reclaimHiddenSlug(newSlug);
    if (findManualServer(originalSlug)) {
      removeManualServerBySlug(originalSlug);
    } else {
      upsertManualServer({
        slug: originalSlug,
        hidden: true,
        name: existing.name,
        category: existing.category || 'Dev Tools',
        description: existing.description || '',
        transport: 'unknown',
        tools: [],
      });
    }
    renamePinnedSlug(originalSlug, newSlug);
  }

  upsertManualServer(server);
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
}

async function approveSubmission(id, body = {}, reviewedBy = '') {
  const sub = readSubmissionFile(id);
  if (!sub) throw new Error('Submission not found');

  const wasAlreadyApproved = sub.reviewStatus === 'approved';
  const server = submissionToManualServer(sub, body);
  validateManualServer(server);
  server.tools = sanitizeTools(server.tools);
  server.name = sanitizeListingText(server.name, 'name');
  server.description = sanitizeListingText(server.description, 'long_description');

  const approvedSummary = sanitizeListingText(body.approvedSummary || body.approved_summary || '', 'approved_summary');
  const acceptSanitized = Boolean(body.acceptSanitizedDescription || body.accept_sanitized_description);
  if (!approvedSummary && !acceptSanitized) {
    throw new Error('Approving a listing requires approved_summary or an explicit accept of the sanitised description');
  }

  const sourceSafety = scanListingText({
    description: server.description,
    tools: server.tools,
  });
  const risk = detectListingRisk({
    name: sub.serverName || server.name,
    description: sub.description || server.description,
    tools: sub.tools || server.tools,
  });

  await recordApproval({
    slug: server.slug,
    approved_summary: approvedSummary,
    accept_sanitized_description: acceptSanitized,
    approved_by: reviewedBy,
  });
  await upsertSafety(server.slug, {
    risk_flags: risk.risk_flags,
    risk_cleared: true,
    held_for_review: false,
    claimed_by: null,
  });

  upsertManualServer(server);
  syncTop100Pin(server.slug, Boolean(body.pinToTop100));

  const pageUrl = `/mcp/${server.slug}`;

  markSubmission(id, 'approved', {
    approvedSlug: server.slug,
    reviewedBy,
  });

  if (sub.submitterEmail) {
    try {
      const { subscribeToNewsletter } = require('./newsletterService');
      await subscribeToNewsletter(sub.submitterEmail, 'mcp-submit-approved', 'admin-approve');
    } catch (err) {
      console.error('Newsletter subscribe on MCP approve failed:', err.message);
    }
  }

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

function registerMcpCatalogAdminRoutes(app, requireAdmin) {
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
      const preview = submissionToManualServer(sub, {});
      const sourceSafety =
        sub.sourceSafety && Array.isArray(sub.sourceSafety.findings)
          ? sub.sourceSafety
          : scanListingText({
              description: sub.description,
              setupInstructions: sub.setupInstructions,
              additionalNotes: sub.additionalNotes,
              tools: preview.tools || sub.tools,
            });
      await ensureListingSafetyReady();
      const sanitised = publicListingText({
        name: sub.serverName || preview.name,
        category: sub.category || preview.category,
        description: sub.description || preview.description,
        tools: preview.tools || sub.tools,
      });
      const risk = detectListingRisk({
        name: sub.serverName,
        description: sub.description,
        tools: preview.tools || sub.tools,
      });
      res.json({
        submission: redactSubmission(sub),
        preview,
        sourceSafety,
        sanitised,
        risk,
        safety: getCachedSafety(preview.slug),
        categories: [...getMcpCategories(), 'Other'],
        alreadyInCatalog: Boolean(findMcpServerBySlug(preview.slug)),
      });
    } catch (err) {
      console.error('MCP submission detail error:', err);
      res.status(500).json({ error: 'Failed to load submission' });
    }
  });

  app.post('/admin/api/mcp/listings/:slug/clear-risk', requireAuth, requireAdmin, async (req, res) => {
    try {
      const safety = await clearListingRisk(req.params.slug);
      res.json({ success: true, safety });
    } catch (err) {
      res.status(400).json({ error: err.message || 'Failed to clear risk flags' });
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
      let message = `Added ${result.server.name} to the catalog`;
      if (result.emailSent) {
        message +=
          '. Approval email sent to submitter (includes Sponsored placement + Share a recipe CTAs).';
      } else if (result.emailError) {
        message += `. Warning: approval email failed (${result.emailError}).`;
      }
      res.json({
        success: true,
        message,
        nextSteps: slug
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
      upsertManualServer(server);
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

  app.get('/admin/api/mcp/catalog/:slug', requireAuth, requireAdmin, async (req, res) => {
    try {
      await ensureListingSafetyReady();
      const server = findMcpServerBySlug(req.params.slug);
      if (!server) return res.status(404).json({ error: 'Server not found in catalog' });
      res.json({
        server: catalogServerToEditPayload(server),
        categories: [...getMcpCategories(), 'Other'],
        safety: getCachedSafety(server.slug),
        held_for_review: isListingHeld(server.slug),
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
  submissionToManualServer,
  upsertManualServer,
  approveSubmission,
  searchCatalogServers,
  updateCatalogServer,
  catalogServerToEditPayload,
  findManualServer,
  validateManualServer,
  editBodyToManualServer,
  parseToolsFromText,
};
