#!/usr/bin/env node
'use strict';

// The founder's private queue for the public business-assessment beta. Operator only: it is not a web page and has no URL.
// It reads and writes the database file named by --db (or BUSINESS_BETA_DB). It never sends mail: `export` writes a file
// for the founder to send by hand, and the founder then records what happened.
const fs = require('fs');
const path = require('path');
const store = require('../services/businessBeta/store');
const { applyBusinessBetaSchema } = require('../services/businessBeta/db');
const { founderTemplate } = require('../services/businessBeta/draft');

const HELP = `Usage: node scripts/business-beta.js --db <file> <command> [...]
  status                                   open requests, capacity, paused or not
  pause | resume                           stop or reopen new intake (existing requests stay reachable here)
  capacity <n>                             most open requests at once
  queue [--all]                            the requests and their status
  show <ref>                               one request: intake, versions, concerns, deliveries
  screen <ref> accept|hold|decline --by <name> [--note <text>]
  draft <ref> --out <file>                 write an editable draft file (the latest version, or a blank structure)
  save <ref> <file> --by <name>            save the edited draft as a new version
  concern <ref> <text> --by <name>         record a concern. It blocks approval until resolved
  resolve <ref> <id> --how <text> --by <name>
  recipient <ref> <email> --by <name>      change the recipient. It withdraws any approval
  approve <ref> --version <n> --recipient <email> --by <name>
  export <ref> --outbox <dir>              prepare the approved note once, as a file. It is NOT sent
  delivered <ref> confirmed|uncertain|not_sent --by <name> [--note <text>]
  response <ref> feedback|followup|conversation|no_response <text> --by <name>
  effort <ref> <minutes> --by <name>       founder minutes spent on this request
  compare <ref>                            what Influzer built, what the founder wrote, what was approved
  followups                                delivered requests with permission, 7 or more days ago, not yet followed up
  summary                                  counts for the learning checkpoint`;

function parse(argv) {
  const flags = {}; const rest = [];
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--all') flags.all = true;
    else if (argv[i].startsWith('--')) { flags[argv[i].slice(2)] = argv[i + 1]; i += 1; } else rest.push(argv[i]);
  }
  return { flags, rest };
}

async function main(argv, { openDb, out = console.log, now } = {}) {
  const { flags, rest } = parse(argv);
  const [command, ...args] = rest;
  if (!command || command === 'help') { out(HELP); return 1; }
  const file = flags.db || process.env.BUSINESS_BETA_DB;
  if (!file) { out('Name the database with --db <file>. There is no default, so the wrong database is never changed by accident.'); return 1; }
  const db = await (openDb || require('../services/businessBeta/db').openFile)(file);
  await applyBusinessBetaSchema(db);
  const by = flags.by;
  const show = (value) => out(typeof value === 'string' ? value : JSON.stringify(value, null, 1));
  const ref = args[0];
  switch (command) {
    case 'status': show(await store.intakeState(db)); return 0;
    case 'pause': await store.pause(db, now); show('Intake paused. The page now shows the full message before asking for anything.'); return 0;
    case 'resume': await store.resume(db, now); show('Intake reopened, up to the capacity limit.'); return 0;
    case 'capacity': await store.setCapacity(db, Number(args[0]), now); show(await store.intakeState(db)); return 0;
    case 'queue': show(await store.listQueue(db, { all: Boolean(flags.all) })); return 0;
    case 'show': {
      const row = await store.byReference(db, ref);
      const versions = (await store.versionsOf(db, row.id)).map((item) => ({ version: item.version, provenance: item.provenance, author: item.author, created_at: item.created_at, sha256: item.sha256.slice(0, 12) }));
      const { all } = require('../services/businessBeta/db');
      const deliveries = await all(db, 'SELECT id, version, recipient, state, prepared_at, resolved_at, note FROM business_beta_deliveries WHERE request_id = ? ORDER BY id', [row.id]);
      show({ reference: row.reference, status: row.status, created_at: row.created_at, recipient: row.email, followup_ok: Boolean(row.followup_ok), screening_note: row.screening_note, concerns: row.concerns, approved: row.approved_version ? { version: row.approved_version, recipient: row.approved_recipient, by: row.approved_by, at: row.approved_at } : null, intake: row.intake, versions, deliveries });
      return 0;
    }
    case 'screen': show(`Now ${await store.screen(db, ref, args[1], { note: flags.note || '', by, now })}.`); return 0;
    case 'draft': {
      if (!flags.out) { out('draft needs --out <file>'); return 1; }
      const row = await store.byReference(db, ref);
      const versions = await store.versionsOf(db, row.id);
      const sheet = versions.find((item) => item.provenance === 'influzer_intake_sheet');
      if (!sheet) { out('Screen and accept the request first.'); return 1; }
      const latest = await store.latestFounder(db, row.id);
      const parsedSheet = JSON.parse(sheet.content_json);
      const draft = latest ? JSON.parse(latest.content_json) : founderTemplate(parsedSheet);
      fs.mkdirSync(path.dirname(path.resolve(flags.out)), { recursive: true });
      fs.writeFileSync(flags.out, `${JSON.stringify({ read_only_intake_sheet: parsedSheet, based_on_version: latest ? latest.version : null, draft }, null, 2)}\n`, { mode: 0o600 });
      show(`Wrote ${flags.out}. Edit only "draft", then run: save ${row.reference} ${flags.out} --by <name>`);
      return 0;
    }
    case 'save': {
      const content = JSON.parse(fs.readFileSync(args[1], 'utf8'));
      show(await store.saveDraft(db, ref, content.draft, { by, now }));
      return 0;
    }
    case 'concern': await store.addConcern(db, ref, args[1], { by, now }); show('Concern recorded. Approval is blocked until it is resolved.'); return 0;
    case 'resolve': await store.resolveConcern(db, ref, args[1], { by, how: flags.how, now }); show('Concern resolved.'); return 0;
    case 'recipient': await store.setRecipient(db, ref, args[1], { by, now }); show('Recipient changed. Any approval was withdrawn.'); return 0;
    case 'approve': show(await store.approve(db, ref, { version: Number(flags.version), recipient: flags.recipient, by, now })); return 0;
    case 'export': {
      if (!flags.outbox) { out('export needs --outbox <dir>'); return 1; }
      const prepared = await store.prepareDelivery(db, ref, { now });
      fs.mkdirSync(flags.outbox, { recursive: true, mode: 0o700 });
      const target = path.join(flags.outbox, `${prepared.reference}-v${prepared.version}-d${prepared.delivery_id}.txt`);
      fs.writeFileSync(target, `To: ${prepared.recipient}\nSubject: ${prepared.subject}\n\n${prepared.body}`, { flag: 'wx', mode: 0o600 });
      show(`Prepared once: ${target}\nRecipient: ${prepared.recipient}\nNOT SENT. Send it by hand to this recipient only, then run: delivered ${prepared.reference} confirmed --by <name>\nIf you cannot tell whether it went, record "uncertain" and check your Sent folder before anything else.`);
      return 0;
    }
    case 'delivered': show(`Delivery recorded as ${await store.recordDelivery(db, ref, args[1], { by, note: flags.note || '', now })}.`); return 0;
    case 'response': await store.recordResponse(db, ref, args[1], args[2], { by, now }); show('Response recorded.'); return 0;
    case 'effort': await store.logEffort(db, ref, Number(args[1]), { by, now }); show('Effort recorded.'); return 0;
    case 'compare': {
      const row = await store.byReference(db, ref);
      const versions = await store.versionsOf(db, row.id);
      const founder = versions.filter((item) => item.provenance === 'founder');
      const { changedFields } = require('../services/businessBeta/draft');
      const first = founder[0] ? JSON.parse(founder[0].content_json) : null;
      const approved = founder.find((item) => item.version === row.approved_version) || (row.status === 'delivered' ? founder.at(-1) : null);
      show({
        generated_by_influzer: versions.find((item) => item.provenance === 'influzer_intake_sheet') ? JSON.parse(versions.find((item) => item.provenance === 'influzer_intake_sheet').content_json) : null,
        first_founder_draft: first ? { version: founder[0].version, author: founder[0].author, content: first } : null,
        approved_or_delivered: approved ? { version: approved.version, author: approved.author, changed_from_first_draft: changedFields(first, JSON.parse(approved.content_json)) } : null,
        provenance: 'Influzer built the intake sheet. Every assessment field was written by the founder.',
      });
      return 0;
    }
    case 'followups': {
      const { all } = require('../services/businessBeta/db');
      const cutoff = new Date((now ? now() : Date.now()) - 7 * 86400000).toISOString();
      show(await all(db, `SELECT r.reference, d.resolved_at AS delivered_at FROM business_beta_requests r JOIN business_beta_deliveries d ON d.request_id = r.id AND d.state = 'confirmed'
        WHERE r.followup_ok = 1 AND d.resolved_at <= ? AND NOT EXISTS (SELECT 1 FROM business_beta_events e WHERE e.request_id = r.id AND e.type = 'response_followup') ORDER BY d.resolved_at`, [cutoff]));
      return 0;
    }
    case 'summary': show(await store.summary(db)); return 0;
    default: out(HELP); return 1;
  }
}

module.exports = { main };
if (require.main === module) main(process.argv.slice(2)).then((code) => { process.exitCode = code; }, (error) => { console.error(error.message); process.exitCode = 1; });
