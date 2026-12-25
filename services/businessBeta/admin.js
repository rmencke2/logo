'use strict';

// The founder's browser page for business assessment requests, behind the site's existing admin sign-in.
//   GET  /admin/assessments          the queue, intake open or paused, capacity, email alerts, what is due for deletion
//   POST /admin/assessments          do = pause | resume | capacity | purge | manual
//   GET  /admin/assessments/:ref     one request: the answers, the next step for its stage, the assessment, the email to send
//   POST /admin/assessments/:ref     do = accept | hold | decline | close | save | approve | prepare | sent | not_sent | feedback | delete
//                                         and, for AI Business Blueprint orders, generate | retry_alert
//   GET  /admin/assessments/:ref/blueprint.pdf | toolkit.zip   the files of the exact approved version, for attaching in Gmail
//
// Every change goes through store.js or retention.js, the same functions and checks as scripts/business-beta.js, which
// stays available. Nothing here sends mail to customers: the founder sends each assessment from their own mailbox
// (the page opens a pre-filled Gmail draft), then records it with "I've sent it".
// Every POST needs the session's CSRF token. Pages are never cached or indexed, and send no referrer.
const store = require('./store');
const retention = require('./retention');
const { intakeSheet, founderTemplate, renderNote, KINDS, FIELDS, SCREENING_CHECKLIST, FEEDBACK_QUESTION } = require('./draft');
const { FREQUENCIES, TEAM_SIZES } = require('./intake');
const { applyBusinessBetaSchema, all, get } = require('./db');
const { ensureCsrfToken } = require('../../middleware/csrf');
const { isBlueprintIntake } = require('./draft');
const bp = () => require('./blueprint/document');

const BASE = '/admin/assessments';
const BY = 'Founder';
const SUBJECT = 'Your business assessment from Influzer'; // the same subject store.prepareDelivery returns
const REF = /^BA-[0-9A-F]{8}$/;

const LABELS = Object.freeze({
  bottleneck: 'Where the time seems to go', evidence: 'Facts it rests on', known: 'What this is based on', assumptions: 'What we are assuming',
  upstream: 'A change further upstream', first_action: 'A first step to try', decision_criterion: 'How they will know it worked',
  clarifying_question: 'The one question', leave_alone_reason: 'Why to leave it as it is', effort_tradeoffs: 'Effort and tradeoffs', internal_notes: 'Internal notes',
});
const DONE = Object.freeze({
  accept: 'Accepted. Write the assessment below.', hold: 'Put on hold.', decline: 'Declined. Email the customer a short note from Gmail to say so.',
  close: 'Closed. Its place in the queue is free again.', save: 'Saved.', approve: 'Approved. The email is ready to send.', prepare: 'The email is ready to send.',
  sent: 'Recorded as sent. Its place in the queue is free again.', not_sent: 'Recorded as not sent. You can edit and approve it again.', feedback: 'Saved.',
  pause: 'New requests are paused. The page now says you are fully booked.', resume: 'New requests are open again.', capacity: 'Capacity saved.',
  purge: 'Expired requests deleted.', generate: 'The engine draft was run again. See the result below.', retry_alert: 'The alert was sent again. See its state below.', manual: 'Noted.', deleted: 'Deleted from the database. Now delete the Gmail thread, then tick it off below.',
});

const snippet = (text, most) => { const value = String(text || '').replace(/\s+/g, ' ').trim(); return value.length > most ? `${value.slice(0, most - 1)}…` : value; };
const label = (list, key) => (list.find(([value]) => value === key) || [null, key || ''])[1];
const gmailUrl = ({ to, subject, body }) => `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(to)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

// Store messages name command-line fields and commands. The page shows the same facts in the page's own words.
function friendly(err) {
  if (err.code === 'stale_draft') return 'A newer version was saved in the meantime, so nothing was saved. Reload the page and make your changes again.';
  if (err.code === 'open_concerns') return 'This request has an open concern, added from the command line. Resolve it there before approving.';
  if (err.code === 'delivery_open') return 'An email for this request is waiting to be marked as sent or not sent. Record that first.';
  if (['stale_delivery', 'stale_approval', 'already_released'].includes(err.code)) return 'The approved assessment changed after the email was prepared, or an email was already prepared. Nothing was changed. If you did not send it, press "I didn\'t send it", then approve again. If you did send it, note what happened and close the request.';
  if (err.code === 'not_paid') return 'This Blueprint order is not paid (or the payment was refunded or disputed), so it cannot be approved or sent. Nothing was changed.';
  if (err.code === 'bad_draft' && /marker|empty/.test(String(err.message))) return `${String(err.message).replace(/^The draft is not complete: /, 'Not ready to approve yet: ')}.`;
  if (err.code === 'bad_state') return 'That step does not fit this request\'s current stage. Nothing was changed. Reload the page to see where it stands.';
  if (!err.code) return 'Something went wrong, and nothing was changed. Please try again.';
  let text = String(err.message || 'That did not work. Nothing was changed.').replace(/ is needed for (first_action|clarifying_question|leave_alone)\b/g, ' is needed');
  for (const [name, words] of Object.entries(LABELS)) text = text.replace(new RegExp(`\\b${name}\\b`, 'g'), `"${words}"`);
  return text;
}

function registerBusinessAssessmentAdmin(app, deps = {}) {
  const env = deps.env || process.env;
  const now = deps.now;

  async function databaseFor() {
    if (deps.getDb) return deps.getDb();
    const { getDatabase } = require('../../database');
    const database = await getDatabase();
    await applyBusinessBetaSchema(database.db);
    return database.db;
  }
  async function currentUser(req) {
    if (deps.currentUser) return deps.currentUser(req);
    const { getOptionalAuthUser } = require('../../auth');
    const user = await getOptionalAuthUser(req);
    if (!user || !user.id) return null;
    const { getDatabase } = require('../../database');
    return (await (await getDatabase()).getUserById(user.id)) || null; // read is_admin fresh, as /admin does
  }
  function mailConfigured() {
    if (deps.mailConfigured) return deps.mailConfigured();
    try { return require('../../emailService').isEmailConfigured(); } catch { return false; }
  }

  async function founderOnly(req, res, next) {
    res.set('Cache-Control', 'no-store');
    res.set('X-Robots-Tag', 'noindex, nofollow');
    res.set('Referrer-Policy', 'no-referrer');
    let user;
    try { user = await currentUser(req); } catch { return res.status(500).type('text/plain').send('The sign-in check failed. Please try again.'); }
    if (!user) return res.redirect(`/login?redirect=${encodeURIComponent(req.originalUrl || BASE)}`);
    if (!user.is_admin) return res.status(403).type('text/plain').send('Admin access required.');
    return next();
  }
  const csrfOk = (req) => { const expected = req.session?.csrfToken; return Boolean(expected) && typeof req.body?._csrf === 'string' && req.body._csrf === expected; };

  function render(req, res, status, model) {
    if (!req.app.get('view engine')) {
      req.app.set('view engine', 'ejs');
      req.app.set('views', require('path').join(__dirname, '..', '..', 'views'));
    }
    res.status(status).render('admin-assessments', {
      cspNonce: res.locals.cspNonce || '', csrfToken: ensureCsrfToken(req) || '', base: BASE, labels: LABELS, kinds: KINDS, limits: FIELDS,
      notice: DONE[req.query?.done] || '', error: '', ...model,
    });
  }

  async function dashboard(db) {
    const state = await store.intakeState(db, env);
    const rows = await all(db, 'SELECT reference, created_at, status, email, intake_json FROM business_beta_requests ORDER BY created_at DESC');
    const today = Date.parse(new Date(now ? now() : Date.now()).toISOString());
    const paidOrders = Object.fromEntries((await all(db, 'SELECT reference, payment_state, engine_status, paid_late FROM business_blueprint_orders WHERE request_id IS NOT NULL')).map((o) => [o.reference, o]));
    const requests = rows.map((row) => {
      const intake = JSON.parse(row.intake_json);
      const blueprint = isBlueprintIntake(intake);
      return { reference: row.reference, created_at: row.created_at, status: row.status, email: row.email, open: store.OPEN.includes(row.status),
        days: Math.floor((today - Date.parse(row.created_at)) / 86400000), business: snippet(intake.business, 80),
        task: snippet(blueprint ? (intake.workflows[0] || {}).description : intake.task, 110), offer: blueprint ? 'Blueprint $49' : 'Free (earlier offer)', order: paidOrders[row.reference] || null };
    });
    const blueprint = {
      unpaid: await require('./blueprint/orders').unpaidOrders(db, { now }),
      failedAlerts: await all(db, "SELECT reference, kind, attempts, last_attempt_at FROM business_beta_notifications WHERE state != 'sent' ORDER BY id DESC LIMIT 50"),
      problems: await all(db, "SELECT reference, outcome, detail, processed_at FROM business_blueprint_payment_events WHERE outcome IN ('mismatch', 'paid_twice', 'refunded', 'disputed', 'paid_late') ORDER BY processed_at DESC LIMIT 50"),
    };
    const counts = Object.fromEntries((await all(db, 'SELECT name, SUM(count) AS n FROM business_beta_counts GROUP BY name')).map((row) => [row.name, row.n]));
    const kept = await retention.retentionStatus(db, { now });
    const summary = await store.summary(db);
    return {
      mode: 'list', state, requests, kept, blueprint, homeTest: await require('./blueprint/homeText').results(db, env),
      alerts: { configured: mailConfigured(), sent: counts.alert_sent || 0, failed: counts.alert_failed || 0 },
      totals: { submissions: summary.submissions, delivered: summary.deliveries_confirmed, responses: summary.responses, full: summary.refused.full, page_views: summary.page_views_counted_here.form_shown },
    };
  }

  async function detail(db, ref) {
    const row = await store.byReference(db, ref);
    const versions = await store.versionsOf(db, row.id);
    const sheetVersion = versions.find((item) => item.provenance === 'influzer_intake_sheet');
    const sheet = sheetVersion ? JSON.parse(sheetVersion.content_json) : intakeSheet(row.intake);
    const latest = await store.latestFounder(db, row.id);
    const delivery = await get(db, 'SELECT * FROM business_beta_deliveries WHERE request_id = ? ORDER BY id DESC LIMIT 1', [row.id]);
    let email = null;
    if (delivery && ['prepared', 'uncertain', 'confirmed'].includes(delivery.state)) {
      const sent = versions.find((item) => item.version === delivery.version);
      if (sent) {
        email = { to: delivery.recipient, subject: SUBJECT, body: renderNote(JSON.parse(sent.content_json), { followup: Boolean(row.followup_ok) }) };
        email.gmail = gmailUrl(email);
      }
    }
    const events = await all(db, 'SELECT type, at, detail_json FROM business_beta_events WHERE request_id = ? ORDER BY id', [row.id]);
    const responses = events.filter((item) => item.type.startsWith('response_')).map((item) => ({ at: item.at, kind: item.type.slice(9), text: JSON.parse(item.detail_json).text || '' }));
    const intake = row.intake;
    if (isBlueprintIntake(intake)) return blueprintDetail(db, row, { versions, sheet, latest, delivery, responses });
    const answers = [
      ['What the business does', intake.business], ['Team size', intake.team_size ? label(TEAM_SIZES, intake.team_size) : ''],
      ['The recurring task', intake.task], ['The last time it happened', intake.example], ['How often', label(FREQUENCIES, intake.frequency)],
      ['Hours a week', intake.hours_per_week == null ? '' : String(intake.hours_per_week)], ['How they handle it today', intake.tools],
      ['Tried or already known', intake.tried], ['The decision they face', intake.decision],
    ];
    return {
      mode: 'detail', row, answers, sheet, checklist: SCREENING_CHECKLIST, feedbackQuestion: FEEDBACK_QUESTION, latest,
      draft: latest ? JSON.parse(latest.content_json) : founderTemplate(sheet), basedOn: latest ? latest.version : '',
      delivery, email, responses, openConcerns: row.concerns.filter((item) => !item.resolved),
    };
  }

  // An AI Business Blueprint order: the payment, the private engine draft, the Blueprint sections, and the exact files to attach.
  async function blueprintDetail(db, row, { versions, sheet, latest, delivery, responses }) {
    const doc = bp();
    const order = await get(db, 'SELECT * FROM business_blueprint_orders WHERE request_id = ?', [row.id]);
    const payments = order ? await all(db, 'SELECT event_type, outcome, detail, processed_at FROM business_blueprint_payment_events WHERE reference = ? ORDER BY processed_at', [row.reference]) : [];
    const alerts = await all(db, 'SELECT kind, state, attempts, last_attempt_at FROM business_beta_notifications WHERE reference = ? ORDER BY id', [row.reference]);
    const engine = order && order.engine_status === 'complete' ? JSON.parse(order.engine_json) : null;
    const ai = await require('./blueprint/aiDraft').status(db, order, { env, now, manual: true });
    const draft = latest ? JSON.parse(latest.content_json) : (ai.draft || engine || doc.blank());
    let email = null;
    let files = null;
    if (delivery && ['prepared', 'uncertain', 'confirmed'].includes(delivery.state)) {
      const sent = versions.find((item) => item.version === delivery.version);
      if (sent) {
        email = { to: delivery.recipient, subject: doc.SUBJECT, body: renderNote(JSON.parse(sent.content_json), { followup: Boolean(row.followup_ok) }) };
        email.gmail = gmailUrl(email);
        if (await require('./blueprint/package').approvedVersion(db, row.id)) files = { version: delivery.version, pdf: `${BASE}/${row.reference}/blueprint.pdf`, zip: `${BASE}/${row.reference}/toolkit.zip` };
      }
    }
    return {
      mode: 'detail', blueprint: true, row, sheet, answers: sheet.facts.map((fact) => [fact.id, fact.text]), checklist: SCREENING_CHECKLIST, feedbackQuestion: doc.FEEDBACK_QUESTION, latest,
      draft, basedOn: latest ? latest.version : '', delivery, email, files, responses, openConcerns: row.concerns.filter((item) => !item.resolved),
      progress: await require('./blueprint/autoDeliver').progress(db, order, { env }),
      order, payments, alerts, ai, aiText: ai.draft ? doc.toText(ai.draft, { reference: row.reference, version: 'AI draft' }) : '', engineText: engine ? doc.toText(engine, { reference: row.reference, version: 'engine draft' }) : '',
      sections: doc.SECTIONS, bpLimits: doc.FIELDS, remaining: doc.problems(draft), fullText: latest ? doc.toText(draft, { reference: row.reference, version: latest.version }) : '',
    };
  }

  const guarded = [founderOnly];

  // The files of the exact approved version, bound to its hash. Nothing is served for a version that was not approved.
  for (const [file, kind] of [['blueprint.pdf', 'pdf'], ['toolkit.zip', 'zip']]) {
    app.get(`${BASE}/:ref/${file}`, ...guarded, async (req, res) => {
      const ref = String(req.params.ref || '').toUpperCase();
      if (!REF.test(ref)) return res.status(404).type('text/plain').send('No such request.');
      try {
        const db = await databaseFor();
        const row = await store.byReference(db, ref);
        const pack = await require('./blueprint/package').approvedVersion(db, row.id);
        if (!pack) return res.status(404).type('text/plain').send('There is no approved Blueprint to download. Approve a version first.');
        const out = require('./blueprint/package').build(pack, kind);
        res.set('Content-Disposition', `attachment; filename="${out.filename}"`);
        return res.type(out.type).send(out.body);
      } catch (err) {
        if (err.code === 'not_found') return res.status(404).type('text/plain').send('No such request.');
        console.error('founder blueprint download failed');
        return res.status(500).type('text/plain').send('The file could not be built.');
      }
    });
  }

  app.get(BASE, ...guarded, async (req, res) => {
    try {
      const db = await databaseFor();
      return render(req, res, 200, await dashboard(db));
    } catch (err) {
      console.error('founder assessments page failed');
      return res.status(500).type('text/plain').send('The assessments page could not load.');
    }
  });

  app.post(BASE, ...guarded, async (req, res) => {
    if (!csrfOk(req)) return res.status(403).type('text/plain').send('Your session expired. Go back, reload the page and try again.');
    const body = req.body || {};
    let db;
    try {
      db = await databaseFor();
      if (body.do === 'pause') await store.pause(db, now);
      else if (body.do === 'resume') await store.resume(db, now);
      else if (body.do === 'capacity') await store.setCapacity(db, Number(body.capacity), now);
      else if (body.do === 'purge') {
        const result = await retention.purge(db, { by: BY, now });
        if (result.failed.length) throw new Error(`${result.done.length} deleted, ${result.failed.length} could not be: ${result.failed.map((item) => `${item.reference} (${item.error})`).join('; ')}`);
      } else if (body.do === 'manual') await retention.confirmManual(db, body.ref, body.step, { by: BY, now });
      else return res.status(400).type('text/plain').send('Unknown action.');
      return res.redirect(303, `${BASE}?done=${body.do}`);
    } catch (err) {
      try { return render(req, res, 409, { ...(await dashboard(db)), error: friendly(err) }); } catch { return res.status(500).type('text/plain').send('That did not work.'); }
    }
  });

  app.get(`${BASE}/:ref`, ...guarded, async (req, res) => {
    const ref = String(req.params.ref || '').toUpperCase();
    if (!REF.test(ref)) return res.status(404).type('text/plain').send('No such request.');
    try {
      const db = await databaseFor();
      return render(req, res, 200, await detail(db, ref));
    } catch (err) {
      if (err.code === 'not_found') return res.status(404).type('text/plain').send('No such request. It may have been deleted.');
      console.error('founder assessment page failed');
      return res.status(500).type('text/plain').send('The request could not load.');
    }
  });

  app.post(`${BASE}/:ref`, ...guarded, async (req, res) => {
    if (!csrfOk(req)) return res.status(403).type('text/plain').send('Your session expired. Go back, reload the page and try again.');
    const ref = String(req.params.ref || '').toUpperCase();
    if (!REF.test(ref)) return res.status(404).type('text/plain').send('No such request.');
    const body = req.body || {};
    const text = (name) => String(body[name] ?? '').replace(/\r\n/g, '\n');
    let db;
    let posted = null;
    try {
      db = await databaseFor();
      switch (body.do) {
        case 'accept': case 'hold': case 'decline':
          await store.screen(db, ref, body.do, { note: text('note').slice(0, 400), by: BY, now }); break;
        case 'close':
          await store.closeRequest(db, ref, { note: text('note'), by: BY, now }); break;
        case 'save': {
          const row = await store.byReference(db, ref);
          posted = isBlueprintIntake(row.intake)
            ? { ...Object.fromEntries(Object.keys(bp().FIELDS).map((name) => [name, text(name)])), kind: bp().KIND }
            : Object.fromEntries(Object.keys(FIELDS).map((name) => [name, text(name)]));
          const basedOn = body.based_on === '' || body.based_on == null ? null : Number(body.based_on);
          await store.saveDraft(db, ref, posted, { by: BY, basedOn, now });
          break;
        }
        case 'approve': {
          const row = await store.byReference(db, ref);
          await store.approve(db, ref, { version: Number(body.version), recipient: row.email, by: BY, now, readAll: body.read_all === 'yes' });
          await store.prepareDelivery(db, ref, { now });
          break;
        }
        case 'prepare': await store.prepareDelivery(db, ref, { now }); break;
        case 'generate': {
          const result = await require('./blueprint/generate').generateDraft(db, ref, { now, runner: deps.engineRunner });
          if (result.status === 'skipped') throw Object.assign(new Error('There is no paid Blueprint order to run the engine for.'), { code: 'no_order' });
          break;
        }
        case 'ai_draft': {
          const ai = require('./blueprint/aiDraft');
          const order = await get(db, 'SELECT * FROM business_blueprint_orders WHERE reference = ?', [ref]);
          if (!(await ai.status(db, order, { env, now, manual: true })).can_start) throw Object.assign(new Error('The AI draft cannot be started for this order now. Reload the page to see where it stands.'), { code: 'no_ai' });
          const auto = ai.isAutomatic(order, env);
          (auto ? require('./blueprint/autoDeliver').deliver(db, ref, { env, now, mailer: deps.mailer, aiFetch: deps.aiFetch, manual: true }) : ai.writeDraft(db, ref, { env, now, fetchImpl: deps.aiFetch })).catch(() => console.error('blueprint AI draft failed'));
          break;
        }
        case 'retry_alert': {
          const auto = require('./blueprint/autoDeliver');
          const kinds = [...Object.keys(require('./blueprint/alerts').KINDS), auto.EMAIL];
          if (!kinds.includes(body.kind)) return res.status(400).type('text/plain').send('Unknown alert.');
          const pending = await get(db, "SELECT 1 FROM business_beta_notifications WHERE reference = ? AND kind = ? AND state != 'sent'", [ref, body.kind]);
          if (!pending) throw Object.assign(new Error('That alert has already been sent, or was never due. Nothing was sent.'), { code: 'no_alert' });
          if (body.kind === auto.EMAIL) { await auto.sendEmail(db, ref, { env, mailer: deps.mailer, now, force: true }); break; }
          await require('./blueprint/alerts').sendAlert(db, { reference: ref, kind: body.kind }, { env, mailer: deps.mailer, now });
          break;
        }
        case 'sent': await store.recordDelivery(db, ref, 'confirmed', { by: BY, now }); break;
        case 'not_sent': await store.recordDelivery(db, ref, 'not_sent', { by: BY, note: 'Marked not sent on the founder page', now }); break;
        case 'feedback': {
          const kind = ['feedback', 'conversation', 'no_response'].includes(body.kind) ? body.kind : 'feedback';
          if (kind !== 'no_response' && !text('text').trim()) throw Object.assign(new Error('Write what they said first.'), { code: 'empty' });
          await store.recordResponse(db, ref, kind, text('text'), { by: BY, now });
          break;
        }
        case 'delete': {
          if (body.confirm !== 'yes') throw Object.assign(new Error('Tick the box to confirm the deletion. Nothing was deleted.'), { code: 'unconfirmed' });
          const reason = body.reason === 'withdrawn' ? 'withdrawn' : 'customer_request';
          await retention.deleteRequest(db, ref, { reason, by: BY, now });
          return res.redirect(303, `${BASE}?done=deleted`);
        }
        default: return res.status(400).type('text/plain').send('Unknown action.');
      }
      return res.redirect(303, `${BASE}/${ref}?done=${body.do}`);
    } catch (err) {
      if (err.code === 'not_found') return res.status(404).type('text/plain').send('No such request. It may have been deleted.');
      try {
        const model = await detail(db, ref);
        // After a refused save the founder's text is shown again, except when a newer version exists: then that version is shown.
        // Keep the version the founder was editing from, so a later save is still checked against it and never overwrites a newer one.
        if (posted && err.code !== 'stale_draft') { model.draft = posted; model.basedOn = body.based_on == null ? '' : String(body.based_on); }
        return render(req, res, 409, { ...model, error: friendly(err) });
      } catch { return res.status(500).type('text/plain').send('That did not work.'); }
    }
  });
}

module.exports = { registerBusinessAssessmentAdmin, BASE, gmailUrl, friendly };
