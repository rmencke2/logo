'use strict';

/**
 * The submit pages while the A/B test runs, and the API of variant B.
 * Register before the routes of the current pages: variant A is passed on to them untouched.
 */

const path = require('node:path');
const rateLimit = require('./limits');
const experiment = require('./experiment');
const store = require('./store');
const { sign, verify, randomId } = require('./tokens');
const { runCheck, describeInput, isListed } = require('./checks');
const { prepareSubmission, loadCheck, mcpCategories, siteCategories, EMAIL } = require('./submit');
const { LABELS, labelFor } = require('./labels');
const { formatToolList, parseToolList, line } = require('./text');
const { stripText } = require('./secrets');
const { detectInput } = require('./detect');
const { getClientIp } = require('../../utils/clientIp');

/** Changes with the page's own files, so that browsers load the new ones. */
const assetVersion = () => ['css/submit-flow.css', 'js/submit-flow.js'].map((file) => { try { return Math.round(require('node:fs').statSync(path.join(__dirname, '..', '..', 'public', file)).mtimeMs).toString(36); } catch { return '1'; } }).join('');
const FLOW_MS = 12 * 60 * 60 * 1000;
const PASS_MS = 60 * 60 * 1000;
const ERROR_CODES = new Set(['network', 'human', 'timeout', 'validation', 'other']);
const TYPES = new Set(['remote', 'local', 'repo', 'website', 'unknown']);

/** What the browser gets. Server text stays text: the page never inserts it as HTML. */
function view(check, id) {
  const { label } = labelFor(check, check.type === 'repo' ? check.tools : []);
  return {
    checkId: id, type: check.type, outcome: check.outcome, reason: check.reason || null, matchedBy: check.matchedBy || null, shown: check.shown, removed: check.removed,
    name: check.name, description: check.description, category: check.category, transport: check.transport, version: check.version, license: check.license, env: check.env, found: check.found,
    package: check.package, hasRepo: Boolean(check.githubUrl), tools: check.tools, toolText: ['repo', 'local'].includes(check.type) ? formatToolList(check.tools) : '', more: Boolean(check.more), listings: check.listings, choices: check.choices, label, privateAddress: /[{}]/.test(check.url || ''),
  };
}

/** A tool list for a draft. JSON is saved as lines, because cleaning it as text could break it. */
function draftTools(raw) {
  const text = (typeof raw === 'string' ? raw : '').slice(0, 60000);
  const parsed = parseToolList(text);
  return (parsed.error ? stripText(text) : formatToolList(parsed.tools)).slice(0, 20000);
}

async function isStaff(req) {
  const hasLogin = req.session?.userId || req.user || req.isAuthenticated?.();
  return hasLogin ? require('../../utils/rateLimitBypass').shouldBypassRateLimit(req) : false;
}

function registerSubmitFlow(app, deps = {}) {
  const now = deps.now || Date.now;
  const verifyHuman = deps.verifyHuman || ((token, ip) => require('../blogFeedbackService').verifyTurnstileToken(token, ip));
  const check = deps.runCheck || runCheck;
  const mail = () => deps.email || require('../../emailService');

  function render(req, res, { entry, visitor = null, qa = false, draft = false }) {
    if (!req.app.get('view engine')) { req.app.set('view engine', 'ejs'); req.app.set('views', path.join(__dirname, '..', '..', 'views')); }
    const mcp = entry === 'mcp';
    if (draft) res.set('X-Robots-Tag', 'noindex');
    return res.render('submit-flow', {
      // Same address, title and canonical link as the current page.
      title: mcp ? 'Submit an MCP Server — Influzer.ai' : 'Scan & list your WebMCP website | Influzer.ai',
      canonicalUrl: `https://www.influzer.ai/${mcp ? 'mcp' : 'webmcp'}/submit`, draft, cspNonce: res.locals.cspNonce || '', assetVersion: assetVersion(),
      config: {
        flow: sign({ kind: 'flow', visitor, qa: qa ? 1 : 0, entry }, FLOW_MS), siteKey: process.env.TURNSTILE_SITE_KEY || '', entry, draft,
        labels: Object.fromEntries(Object.entries(LABELS).map(([key, label]) => [key, { text: label.text, style: label.style }])), mcpCategories: mcpCategories(), siteCategories: siteCategories(), topics: store.TOPICS,
        account: Boolean(req.session?.userId || req.user),
      },
    });
  }

  const page = (entry) => async (req, res, next) => {
    // Links in scan report emails, and the form for ChatGPT plugins, are on the current page. They are not part of the test.
    if (req.query?.scan || req.query?.form === 'plugin') return next();
    let chosen;
    try { chosen = await experiment.assign(req, res, { staff: await isStaff(req), ...(deps.random ? { random: deps.random } : {}) }); } catch (err) { console.error('submit test assignment failed:', err.code || err.name); return next(); }
    if (chosen.touched) { res.set('Cache-Control', 'private, no-store'); res.vary('Cookie'); res.vary('User-Agent'); }
    if (chosen.counted && req.method === 'GET') await experiment.track('submit_view', { ...chosen, entry });
    if (chosen.variant !== 'b') return next();
    try { return render(req, res, { entry, ...chosen }); } catch (err) { console.error('submit flow page failed:', err.name); return next(); }
  };
  app.get('/mcp/submit', page('mcp'));
  app.get('/webmcp/submit', page('webmcp'));
  // The link in a draft email. The secret part follows a #, so it never reaches a server log.
  app.get('/mcp/submit/draft', (req, res) => {
    res.set('Cache-Control', 'private, no-store');
    res.set('Referrer-Policy', 'no-referrer');
    const known = experiment.readCookie(req);
    render(req, res, { entry: 'mcp', draft: true, visitor: known?.variant === 'b' && !known.qa ? known.visitor : null });
  });

  /** Counts what variant A sends, without touching the request or the answer. */
  const watch = (kind) => async (req, res, next) => {
    let known = null;
    try { known = (await experiment.loadState()).on ? experiment.readCookie(req) : null; } catch { /* not counted */ }
    if (!known?.visitor || experiment.isBot(req) || await isStaff(req)) return next();
    const { json } = res;
    const { primary_url: address, github_url: githubUrl } = req.body || {};
    const listed = kind === 'mcp' ? isListed({ url: typeof address === 'string' ? address.trim() : '', githubUrl: String(githubUrl || '') }) : isListed({ website: /^https?:/i.test(req.body?.url || '') ? req.body.url : `https://${req.body?.url || ''}` });
    res.json = function counted(body) {
      const reference = kind === 'mcp' ? body?.reference : body?.scan?.id && `scan-${body.scan.id}`;
      const type = kind === 'webmcp' ? 'website' : { http: 'remote', sse: 'remote', stdio: 'local' }[req.body?.transport] || 'unknown';
      const work = async () => {
        if (reference) {
          await experiment.rememberSubmission({ listed, reference, variant: known.variant, visitor: known.visitor, type, newsletter: kind === 'mcp' || req.body?.newsletter !== false });
          await experiment.track('submit_completed', { ...known, type });
        }
        if (res.statusCode >= 400) await experiment.track('submit_error', { ...known, type, outcome: `http_${res.statusCode}` });
      };
      work().catch((err) => console.error('submit test not counted:', err.code || err.name));
      return json.call(this, body);
    };
    return next();
  };
  app.post('/api/mcp/submit', watch('mcp'));
  app.post('/api/webmcp/v1/scans', watch('webmcp'));

  // ---- API of variant B ----
  const say = (res, status, code, message, extra = {}) => res.status(status).json({ ok: false, code, message, ...extra });
  /** The header makes a browser ask first, so another site cannot send these requests. */
  const flow = (handler) => async (req, res) => {
    res.set('Cache-Control', 'no-store');
    const values = verify(req.get('x-submit-flow'), 'flow');
    if (!values) return say(res, 403, 'expired', 'This page was open for a long time. Copy what you typed and reload the page.');
    req.flow = { variant: 'b', visitor: values.visitor || null, entry: values.entry, qa: Boolean(values.qa) };
    req.net = rateLimit.network(getClientIp(req));
    if (req.flow.visitor && await isStaff(req)) req.flow.visitor = null;
    try { return await handler(req, res); } catch (err) {
      console.error('submit flow request failed:', req.path, err.code || err.name); // no message: it can repeat what was pasted
      return say(res, 500, 'error', 'Something went wrong on our side. What you typed is still here. Please try again.');
    }
  };
  const post = (name, handler) => app.post(`/api/submit/${name}`, flow(handler));

  /** @returns {Promise<{ ok: boolean, pass?: string }>} a pass lasts an hour, so people prove it once */
  async function human(req) {
    const pass = verify(req.body?.pass, 'human');
    if (pass) return rateLimit.allow('pass', pass.id) ? { ok: true, pass: req.body.pass } : { ok: false };
    if (!rateLimit.allow('human', req.net)) return { ok: false };
    const answer = await Promise.race([verifyHuman(req.body?.humanToken, getClientIp(req)), new Promise((resolve) => { setTimeout(() => resolve({ success: false }), 8000).unref(); })]);
    return answer?.success ? { ok: true, pass: sign({ kind: 'human', id: randomId(9) }, PASS_MS) } : { ok: false };
  }
  const needHuman = (res) => say(res, 403, 'human', 'We could not confirm that you are a person. You can still fill it in yourself.');
  const tooMany = (res) => say(res, 429, 'limit', 'That was a lot of checks in a short time. You can fill it in yourself, or try again in an hour.');
  /** Off stops the checks at once, also for pages that are still open. Staff can go on testing. */
  const isOpen = async (req) => (await experiment.loadState()).on || (req.flow.qa && await isStaff(req));

  async function answer(req, res, result, pass) {
    const id = await store.saveCheck(result);
    await experiment.track('submit_check_result', { ...req.flow, type: result.type, outcome: result.outcome });
    return res.json({ ok: true, pass, check: view(result, id) });
  }

  post('check', async (req, res) => {
    const { input, choice, folder, another } = req.body || {};
    if (typeof input !== 'string' || !input.trim()) return say(res, 400, 'empty', 'Paste a URL, a repo, a package or a command first.');
    if (input.length > 20000) return say(res, 400, 'too_long', 'This text is too long. Paste only the part for your server.');
    if (!(await isOpen(req))) return say(res, 409, 'closed', 'Checks are paused at the moment. You can fill it in yourself.');
    const person = await human(req);
    if (!person.ok) return needHuman(res);
    if (!rateLimit.allow('check', req.net)) return tooMany(res);
    await experiment.track('submit_check_started', req.flow);
    let result;
    try {
      result = await rateLimit.withSlot(() => check(input, { choice: Number.isInteger(choice) ? choice : undefined, folder: typeof folder === 'string' ? folder.slice(0, 200) : undefined, another: another === true, deps: deps.checks }));
    } catch (err) {
      console.error('submit check failed:', err.code || err.name);
      result = { ...describeInput(input, { choice }), outcome: err.code === 'BUSY' ? 'busy' : 'failed' };
    }
    return answer(req, res, result, person.pass);
  });

  // The key exists only in this request. It is not stored, logged, returned or counted.
  post('key', async (req, res) => {
    const old = await store.readCheck(req.body?.checkId);
    const key = String(req.body?.key || '').trim().replace(/^Bearer\s+/i, '');
    if (!old || old.outcome !== 'needs_login') return say(res, 404, 'gone', 'This check is no longer available. Please check the address again.');
    if (/[{}]/.test(old.url)) return say(res, 400, 'private_address', 'The address itself holds a private key, so we cannot use it. Paste the tool list instead.');
    if (key.length < 8 || key.length > 2048 || !/^[\x21-\x7e]+$/.test(key)) return say(res, 400, 'key', 'Paste the key as one piece, without spaces.');
    if (!(await isOpen(req))) return say(res, 409, 'closed', 'Checks are paused at the moment. Paste the tool list, or submit without tools.');
    const person = await human(req);
    if (!person.ok) return needHuman(res);
    if (!rateLimit.allow('key', req.net)) return tooMany(res);
    const result = await rateLimit.withSlot(() => check(old.url, { key, another: true, deps: deps.checks })).catch((err) => { if (err.code === 'BUSY') return { outcome: 'busy' }; throw err; });
    // A server could send the key back in a name or a description.
    const clean = JSON.parse(JSON.stringify(result).split(JSON.stringify(key).slice(1, -1)).join('<removed>'));
    if (clean.outcome === 'answered') return answer(req, res, clean, person.pass);
    await experiment.track('submit_check_result', { ...req.flow, type: 'remote', outcome: clean.outcome === 'needs_login' ? 'key_refused' : 'key_failed' });
    return say(res, 422, 'key', clean.outcome === 'needs_login' ? 'The server did not accept this key. Try another one, or paste the tool list.' : 'The server took the key but did not give us its tools. Paste the tool list instead.', { pass: person.pass });
  });

  post('scan', async (req, res) => {
    const old = await store.readCheck(req.body?.checkId);
    if (!old || !old.url || !['website', 'already_listed'].includes(old.outcome) || old.type !== 'website') return say(res, 404, 'gone', 'This check is no longer available. Please check the address again.');
    if (!(await isOpen(req))) return say(res, 409, 'closed', 'Scans are paused at the moment. You can fill it in yourself.');
    const person = await human(req);
    if (!person.ok) return needHuman(res);
    if (!rateLimit.allow('scan', req.net)) return tooMany(res);
    try {
      const start = deps.startScan || require('../webmcp/scanService').startReviewScan;
      await store.setScan(req.body.checkId, await start({ url: old.url, ip: getClientIp(req) }));
    } catch (err) {
      return say(res, 503, 'busy', err.code === 'BUSY' ? 'Another scan is running. Try again in a minute, or fill it in yourself.' : 'The scan could not start. You can fill it in yourself.');
    }
    return res.status(202).json({ ok: true, pass: person.pass });
  });

  post('scan-status', async (req, res) => {
    const stored = await store.readCheck(req.body?.checkId);
    const scan = stored?.scanId ? await require('../webmcp/scanStore').getScan(stored.scanId) : null;
    if (!scan) return say(res, 404, 'gone', 'This scan is no longer available. Please check the address again.');
    const done = ['completed', 'failed'].includes(scan.status);
    if (!done) return res.json({ ok: true, done: false });
    const result = await loadCheck(req.body.checkId);
    const outcome = result.outcome === 'scanned' ? 'scanned' : scan.status === 'failed' ? 'scan_failed' : 'no_webmcp_tools';
    if (req.body.count === true) await experiment.track('submit_check_result', { ...req.flow, type: 'website', outcome });
    return res.json({ ok: true, done: true, check: { ...view(result, req.body.checkId), outcome } });
  });

  post('event', async (req, res) => {
    const { event, type, outcome } = req.body || {};
    if (rateLimit.allow('event', req.net) && ['submit_step2_view', 'submit_error'].includes(event)) {
      await experiment.track(event, { ...req.flow, type: TYPES.has(type) ? type : null, outcome: ERROR_CODES.has(outcome) ? outcome : null });
    }
    return res.status(204).end();
  });

  const sending = new Map(); // a double click sends the same key twice at the same moment
  async function complete(req) {
    const body = req.body || {};
    const submissionKey = /^[\w-]{16,64}$/.test(body.submissionKey || '') ? body.submissionKey : null;
    const fail = async (status, code, message, extra) => { if (rateLimit.allow('event', req.net)) await experiment.track('submit_error', { ...req.flow, outcome: code }); return { status, body: { ok: false, code, message, ...extra } }; };
    if (!rateLimit.allow('complete', req.net)) return fail(429, 'limit', 'Too many tries from this connection. Nothing was lost: try again in an hour.');
    if (String(body.website || '').trim()) return fail(400, 'spam', 'Submission rejected.');
    const { errors, existing, payload } = await prepareSubmission(body, { deps: deps.checks });
    if (errors) return fail(400, 'validation', 'Please look at the marked fields.', { errors });
    if (existing) return fail(409, 'already_listed', 'This one is already listed.', { listings: existing.listings, matchedBy: existing.by });

    const done = (reference) => ({ status: 200, body: { ok: true, reference, badge: badgeFor(payload), label: payload.check.label } });
    const earlier = await experiment.earlierSubmission(submissionKey);
    if (earlier) return done(earlier);
    // Without the human check a submission is still possible, but only a few an hour.
    const person = body.pass || body.humanToken ? await human(req) : { ok: false };
    const submissions = require('../mcpSubmissionService');
    const ip = getClientIp(req);
    const allowed = person.ok ? await submissions.checkMcpSubmitRateLimit(req.net) : rateLimit.allow('unverified', req.net);
    if (!allowed) return fail(429, 'limit', 'Too many submissions from this connection. Nothing was lost: try again in an hour.');

    let { flow: who } = req;
    const draft = body.draftToken ? await store.readDraft(body.draftToken) : null;
    if (draft?.visitor) who = { ...who, visitor: draft.visitor };
    const user = await require('../../auth').getOptionalAuthUser(req).catch(() => null);
    const saved = {
      ...payload, ip, submittedAt: new Date(now()).toISOString(), reviewStatus: 'pending', ...(req.flow.qa ? { qa: true } : {}), ...(person.ok ? {} : { humanCheck: 'missing' }),
      sourceSafety: require('../mcpSourceSafety').scanListingText({ description: payload.description, setupInstructions: '', additionalNotes: '', tools: payload.tools }), ...(user?.id ? { submitterUserId: user.id, submitterName: user.name || '' } : {}),
    };
    const listed = payload.kind === 'webmcp' ? isListed({ website: payload.siteUrl }) : false; // others were stopped above
    const reference = path.basename(submissions.persistSubmission(saved), '.json');
    // It is saved. From here on nothing may look like a failure to the owner.
    const later = [
      experiment.rememberSubmission({ listed, reference, submissionKey, variant: 'b', visitor: who.visitor, type: payload.detectedType, label: payload.check.label, newsletter: payload.newsletterOptIn }),
      experiment.track('submit_completed', { ...who, type: payload.detectedType, label: payload.check.label }),
      payload.newsletterOptIn ? require('../newsletterService').subscribeToNewsletter(payload.submitterEmail, 'submit-flow', ip) : null,
      draft ? store.deleteDraft(body.draftToken) : null,
    ];
    for (const result of await Promise.allSettled(later)) if (result.status === 'rejected') console.error('after submit:', result.reason?.code || result.reason?.name);
    mail().sendMcpSubmissionEmail(submissions.submissionNotification(saved)).catch((err) => console.error('submission saved, but the email to us failed:', err.code || err.name));
    return done(reference);
  }
  post('complete', async (req, res) => {
    const id = String(req.body?.submissionKey || '');
    const running = id && sending.get(id);
    const work = running || complete(req);
    if (id && !running) { sending.set(id, work); work.finally(() => sending.delete(id)).catch(() => {}); }
    const { status, body } = await work;
    return res.status(status).json(body);
  });

  post('draft', async (req, res) => {
    const body = req.body || {};
    const email = String(body.email || '').trim().toLowerCase();
    if (email.length > 254 || !EMAIL.test(email)) return say(res, 400, 'validation', 'Please look at the marked fields.', { errors: { email: 'Write the email address that should get the link.' } });
    if (!(await isOpen(req))) return say(res, 409, 'closed', 'Drafts are paused at the moment. You can still submit now with what you have.');
    const person = await human(req);
    if (!person.ok) return say(res, 403, 'human', 'We only email a link after the human check. You can still submit now with what you have.');
    // The answer is the same when an address had enough mails, so nobody learns who has a draft.
    const sent = { ok: true, pass: person.pass, days: 7 };
    if (!rateLimit.allow('draft', req.net)) return tooMany(res);
    if (!rateLimit.allow('draftEmail', email) || !rateLimit.allow('allDrafts', 'all')) return res.json(sent);
    const known = await store.readCheck(body.checkId);
    const found = known || detectInput(body.input);
    const token = await store.saveDraft({
      email, visitor: req.flow.visitor,
      draft: { input: found.type === 'unknown' ? '' : line(found.shown, 300), kind: body.kind === 'website' ? 'website' : 'mcp', name: line(body.name, 200), description: stripText(line(body.description, 2000)), category: line(body.category, 80), tools: draftTools(body.tools), link: stripText(line(body.link, 500)) },
    });
    try { await mail().sendSubmitDraftEmail({ to: email, link: `${(process.env.BASE_URL || 'https://www.influzer.ai').replace(/\/$/, '')}/mcp/submit/draft#${token}` }); } catch (err) {
      console.error('draft email failed:', err.code || err.name);
      await store.deleteDraft(token);
      return say(res, 503, 'mail', 'We could not send the email. You can submit now with what you have.');
    }
    return res.json(sent);
  });

  post('draft-open', async (req, res) => {
    if (!rateLimit.allow('open', req.net)) return tooMany(res);
    const found = await store.readDraft(req.body?.token);
    return found ? res.json({ ok: true, draft: found.draft }) : say(res, 404, 'gone', 'This link no longer works. Links last 7 days, and a newer one replaces an older one.');
  });

  post('suggest', async (req, res) => {
    const { kind, slug, topic, note } = req.body || {};
    const exists = kind === 'mcp' ? require('../mcpDirectoryService').findMcpServerBySlug(String(slug)) : kind === 'webmcp' ? require('../webmcpDirectoryService').findSiteByHost(String(slug)) : null;
    if (!exists) return say(res, 404, 'gone', 'We could not find this listing.');
    const errors = {};
    if (!Object.hasOwn(store.TOPICS, String(topic))) errors.topic = 'Choose what should change.';
    if (line(note, 500).length < 10) errors.note = 'Write in a few words what is right instead.';
    if (Object.keys(errors).length) return say(res, 400, 'validation', 'Please look at the marked fields.', { errors });
    const person = await human(req);
    if (!person.ok) return say(res, 403, 'human', 'We could not confirm that you are a person. Please reload the page and try again.');
    if (!rateLimit.allow('suggest', req.net)) return say(res, 429, 'limit', 'Thank you. You sent a few suggestions today already. Please come back tomorrow.');
    await store.addSuggestion({ kind, slug: exists.slug || exists.host, topic, note });
    return res.json({ ok: true, pass: person.pass });
  });
}

/** The existing badge, by address. A badge for a listing that is not live yet would show an error. */
function badgeFor({ transport, primaryUrl }) {
  const { httpsRemoteUrl, isPublicServerUrl } = require('../mcpInstallSnippets');
  const { badgeUrlForRemote, badgeMarkdown } = require('../mcpHandshakeBadge');
  if (!['http', 'sse'].includes(transport) || /[{}]/.test(primaryUrl) || !isPublicServerUrl(httpsRemoteUrl({ mcp_endpoint: primaryUrl }))) return null;
  return badgeMarkdown({ badgeUrl: badgeUrlForRemote(primaryUrl) });
}

module.exports = { registerSubmitFlow };
