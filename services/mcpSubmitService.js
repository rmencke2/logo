'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const {
  openAndMigrate,
  run,
  get,
  all,
} = require('./mcpListingSafetyDb');
const { normalizeSubmitUrl } = require('./mcpSubmitSsrf');
const { probeRemoteMcp } = require('./mcpSubmitProbe');
const { sanitizeListingText, sanitizeTools } = require('./mcpListingSanitizer');
const { submitRateLimitKey } = require('./mcpSubmitClientIp');
const { detectListingRisk } = require('./mcpInjectionDetector');
const { upsertSafety } = require('./mcpListingSafetyDb');
const { readProfile, assessmentGaps, fetchGithubProfile } = require('./mcpSubmitProfile');

const BLOCKLIST_PATH = path.join(__dirname, '..', 'data', 'mcp-submit-blocklist.json');
const SUBMISSIONS_DIR =
  process.env.MCP_SUBMISSIONS_DIR || path.join(__dirname, '..', 'data', 'mcp-submissions');

function limits() {
  return {
    perIpHour: Number(process.env.MCP_SUBMIT_PER_IP_HOUR) || 3,
    perIpDay: Number(process.env.MCP_SUBMIT_PER_IP_DAY) || 10,
    globalDay: Number(process.env.MCP_SUBMIT_GLOBAL_DAY) || 50,
  };
}

function loadBlocklist() {
  try {
    return JSON.parse(fs.readFileSync(BLOCKLIST_PATH, 'utf8'));
  } catch {
    return { domains: [], patterns: [] };
  }
}

function hostBlocked(hostname, domains) {
  const host = String(hostname || '').toLowerCase();
  return (domains || []).some((domain) => {
    const d = String(domain || '').toLowerCase().replace(/^\*\./, '');
    return host === d || host.endsWith(`.${d}`);
  });
}

function urlBlocked(normalizedUrl) {
  const list = loadBlocklist();
  let host = '';
  try {
    host = new URL(normalizedUrl).hostname;
  } catch {
    return true;
  }
  if (hostBlocked(host, list.domains)) return true;
  return (list.patterns || []).some((pattern) => {
    try {
      return new RegExp(pattern, 'i').test(normalizedUrl);
    } catch {
      return false;
    }
  });
}

function logReject({ ip, normalizedUrl, reason }) {
  console.warn(
    JSON.stringify({
      event: 'mcp_submit_rejected',
      ip,
      normalized_url: normalizedUrl || null,
      reason,
    }),
  );
}

async function recordEvent({ rateKey, ip, normalizedUrl, accepted, reason }) {
  const db = await openAndMigrate();
  await run(
    db,
    `INSERT INTO mcp_submit_events (rate_key, ip, normalized_url, accepted, reason, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [rateKey, ip, normalizedUrl || null, accepted ? 1 : 0, reason || null, new Date().toISOString()],
  );
}

async function countEvents(sql, params) {
  const db = await openAndMigrate();
  const row = await get(db, sql, params);
  return Number(row?.n || 0);
}

async function findExisting({ normalizedUrl, repoUrl }) {
  const db = await openAndMigrate();
  const byUrl = await get(db, 'SELECT * FROM mcp_tool_submissions WHERE normalized_url = ?', [normalizedUrl]);
  if (byUrl) return byUrl;
  if (repoUrl) {
    return get(db, 'SELECT * FROM mcp_tool_submissions WHERE repo_url = ?', [repoUrl]);
  }
  return null;
}

async function mergePendingProfile(existing, detected, profile, ctx) {
  if (existing.status !== 'pending_review') return detected;
  const nextProfile = {
    ...(detected.profile || {}),
    docs_url: profile.docs_url || detected.profile?.docs_url || null,
    business_url: profile.business_url || detected.profile?.business_url || null,
    use_case: profile.use_case || detected.profile?.use_case || null,
    commercial: profile.commercial || Boolean(detected.profile?.commercial),
    pricing:
      profile.pricing?.status === 'claimed'
        ? profile.pricing
        : detected.profile?.pricing || profile.pricing,
  };
  const github =
    detected.github && detected.github.status === 'observed'
      ? detected.github
      : await fetchGithubProfile(existing.repo_url || '', { fetchImpl: ctx.githubFetch });
  const merged = {
    ...detected,
    profile: nextProfile,
    github,
    assessment_gaps: assessmentGaps(nextProfile, github),
  };
  const db = await openAndMigrate();
  await run(
    db,
    `UPDATE mcp_tool_submissions SET detected_json = ?, updated_at = ? WHERE id = ?`,
    [JSON.stringify(merged), new Date().toISOString(), existing.id],
  );
  const file = path.join(SUBMISSIONS_DIR, `${existing.id}.json`);
  if (fs.existsSync(file)) {
    const current = JSON.parse(fs.readFileSync(file, 'utf8'));
    current.docsUrl = nextProfile.docs_url || current.docsUrl || '';
    current.businessUrl = nextProfile.business_url || current.businessUrl || '';
    current.useCase = nextProfile.use_case || current.useCase || '';
    current.commercial = nextProfile.commercial;
    current.pricing = nextProfile.pricing?.status === 'claimed' ? nextProfile.pricing : current.pricing || null;
    current.github = github;
    current.assessmentGaps = merged.assessment_gaps;
    if (github.stars != null) current.stars = String(github.stars);
    fs.writeFileSync(file, `${JSON.stringify(current, null, 2)}\n`, 'utf8');
  }
  return merged;
}

function persistReviewFile(payload) {
  if (!fs.existsSync(SUBMISSIONS_DIR)) fs.mkdirSync(SUBMISSIONS_DIR, { recursive: true });
  const file = path.join(SUBMISSIONS_DIR, `${payload.id}.json`);
  fs.writeFileSync(file, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  return file;
}

async function submitMcpServer(args = {}, ctx = {}) {
  const ip = ctx.ip || 'unknown';
  const accountId = ctx.accountId || null;
  const rateKey = submitRateLimitKey({ ip, accountId });
  const probe = ctx.probe || probeRemoteMcp;
  let normalizedUrl = '';
  let repoUrl = '';

  try {
    normalizedUrl = normalizeSubmitUrl(args.server_url || args.url || '');
  } catch (err) {
    logReject({ ip, normalizedUrl: String(args.server_url || ''), reason: err.message });
    await recordEvent({ rateKey, ip, normalizedUrl: null, accepted: false, reason: err.message });
    return { error: err.message, status: 'rejected' };
  }

  if (args.repo_url) {
    try {
      repoUrl = normalizeSubmitUrl(args.repo_url);
    } catch (err) {
      logReject({ ip, normalizedUrl, reason: 'invalid_repo_url' });
      await recordEvent({ rateKey, ip, normalizedUrl, accepted: false, reason: 'invalid_repo_url' });
      return { error: 'repo_url must be a public https URL', status: 'rejected' };
    }
  }

  const profileRead = readProfile(args);
  if (profileRead.errors.length) {
    const reason = profileRead.errors[0];
    logReject({ ip, normalizedUrl, reason });
    await recordEvent({ rateKey, ip, normalizedUrl, accepted: false, reason });
    return { error: reason, status: 'rejected' };
  }
  const profile = profileRead.profile;

  if (urlBlocked(normalizedUrl) || (repoUrl && urlBlocked(repoUrl))) {
    logReject({ ip, normalizedUrl, reason: 'blocklist' });
    await recordEvent({ rateKey, ip, normalizedUrl, accepted: false, reason: 'blocklist' });
    return { error: 'This URL is blocked from submission', status: 'rejected' };
  }

  const existing = await findExisting({ normalizedUrl, repoUrl });
  if (existing) {
    const detected = JSON.parse(existing.detected_json);
    const merged = await mergePendingProfile(existing, detected, profile, ctx);
    return {
      submission_id: existing.id,
      status: existing.status,
      idempotent: true,
      detected: merged,
    };
  }

  const { perIpHour, perIpDay, globalDay } = limits();
  const hourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const hourCount = await countEvents(
    `SELECT COUNT(*) AS n FROM mcp_submit_events WHERE rate_key = ? AND accepted = 1 AND created_at >= ?`,
    [rateKey, hourAgo],
  );
  const dayCount = await countEvents(
    `SELECT COUNT(*) AS n FROM mcp_submit_events WHERE rate_key = ? AND accepted = 1 AND created_at >= ?`,
    [rateKey, dayAgo],
  );
  const globalCount = await countEvents(
    `SELECT COUNT(*) AS n FROM mcp_submit_events WHERE accepted = 1 AND created_at >= ?`,
    [dayAgo],
  );
  if (hourCount >= perIpHour || dayCount >= perIpDay || globalCount >= globalDay) {
    const reason = globalCount >= globalDay ? 'global_cap' : 'rate_limit';
    logReject({ ip, normalizedUrl, reason });
    await recordEvent({ rateKey, ip, normalizedUrl, accepted: false, reason });
    return { error: 'Submission rate limit exceeded', status: 'rejected' };
  }

  let detected;
  try {
    detected = await probe(normalizedUrl);
  } catch (err) {
    logReject({ ip, normalizedUrl, reason: err.message || 'handshake_failed' });
    await recordEvent({ rateKey, ip, normalizedUrl, accepted: false, reason: err.message || 'handshake_failed' });
    return { error: err.message || 'MCP handshake failed', status: 'rejected' };
  }
  if (!detected?.ok) {
    logReject({ ip, normalizedUrl, reason: detected?.error || 'handshake_failed' });
    await recordEvent({ rateKey, ip, normalizedUrl, accepted: false, reason: 'handshake_failed' });
    return { error: detected?.error || 'MCP handshake failed', status: 'rejected' };
  }

  const note = sanitizeListingText(args.note || '', 'short_description');
  const contact = String(args.contact_email || '').trim().toLowerCase().slice(0, 254);
  const id = `mcp-submit-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
  const now = new Date().toISOString();
  const sanitisedTools = sanitizeTools(detected.tools || []);
  const github = await fetchGithubProfile(repoUrl || '', { fetchImpl: ctx.githubFetch });
  const publicDetected = {
    server_url: normalizedUrl,
    repo_url: repoUrl || null,
    server_name: sanitizeListingText(detected.server_name || '', 'name') || null,
    server_version: detected.server_version || null,
    auth_type: detected.auth_type,
    protocol_version: detected.protocol_version,
    capabilities: detected.capabilities || [],
    instructions: detected.instructions || null,
    tools: sanitisedTools,
    risk_flags: detected.risk?.risk_flags || [],
    profile,
    github,
    assessment_gaps: assessmentGaps(profile, github),
    untrusted_fields: ['server_name', 'instructions', 'tools[].description', 'profile.use_case', 'profile.pricing.summary'],
  };

  const db = await openAndMigrate();
  await run(
    db,
    `INSERT INTO mcp_tool_submissions (
      id, normalized_url, repo_url, contact_email, note, status, detected_json, submitter_ip, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, 'pending_review', ?, ?, ?, ?)`,
    [id, normalizedUrl, repoUrl || null, contact || null, note || null, JSON.stringify(publicDetected), ip, now, now],
  );
  await recordEvent({ rateKey, ip, normalizedUrl, accepted: true, reason: 'accepted' });

  persistReviewFile({
    id,
    serverName: publicDetected.server_name || new URL(normalizedUrl).hostname,
    suggestedSlug: (publicDetected.server_name || new URL(normalizedUrl).hostname)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, ''),
    description: note || `Submitted MCP server at ${new URL(normalizedUrl).hostname}`,
    category: 'Other',
    transport: 'http',
    primaryUrl: normalizedUrl,
    githubUrl: repoUrl || '',
    docsUrl: profile.docs_url || '',
    businessUrl: profile.business_url || '',
    useCase: profile.use_case || '',
    commercial: profile.commercial,
    pricing: profile.pricing.status === 'claimed' ? profile.pricing : null,
    stars: github.stars != null ? String(github.stars) : '',
    github,
    assessmentGaps: publicDetected.assessment_gaps,
    tools: sanitisedTools,
    submitterEmail: contact,
    additionalNotes: note,
    submittedAt: now,
    reviewStatus: 'pending',
    source: 'submit_mcp_server',
    sourceSafety: detectListingRisk({
      name: detected.server_name,
      description: note,
      tools: detected.tools,
    }),
    claimed_by: null,
  });

  if (detected.risk?.flagged) {
    await upsertSafety(`pending:${id}`, {
      risk_flags: detected.risk.risk_flags,
      risk_cleared: false,
      claimed_by: null,
    });
  }

  return {
    submission_id: id,
    status: 'pending_review',
    detected: publicDetected,
    notice: 'This sends a server for public listing after human review. Nothing is published automatically.',
  };
}

module.exports = {
  submitMcpServer,
  limits,
  loadBlocklist,
  urlBlocked,
  submitRateLimitKey,
};
