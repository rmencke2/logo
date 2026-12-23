#!/usr/bin/env node
'use strict';

// The founder's private queue for the public business-assessment beta. Operator only: it is not a web page and has no URL.
// It reads and writes the database file named by --db (or BUSINESS_BETA_DB). It never sends mail: `export` writes a file
// for the founder to send by hand, and the founder then records what happened.
// Every command except `init` needs an existing file that already holds the beta tables, and prints the full path it used,
// so a mistyped path is refused instead of becoming a new, empty database.
const fs = require('fs');
const path = require('path');
const store = require('../services/businessBeta/store');
const { applyBusinessBetaSchema, applyRetentionSchema, checkBusinessBetaSchema, run } = require('../services/businessBeta/db');
const retention = require('../services/businessBeta/retention');
const { founderTemplate } = require('../services/businessBeta/draft');

const HELP = `Usage: node scripts/business-beta.js --db <file> <command> [...]
  init [--create]                          add the beta tables to this database on purpose (--create also makes a new file)
  status                                   open requests, capacity, paused or not
  pause | resume                           stop or reopen new intake (existing requests stay reachable here)
  capacity <n>                             most open requests at once
  queue [--all]                            the requests and their status
  show <ref>                               one request: intake, versions, concerns, deliveries
  screen <ref> accept|hold|decline --by <name> [--note <text>]
  close <ref> --by <name> --note <why>     end an open request without delivery. It frees its capacity slot
  draft <ref> --out <file>                 write an editable draft file (the latest version, or a blank structure)
  save <ref> <file> --by <name>            save the edited draft as a new version. Refused if a newer version exists
  concern <ref> <text> --by <name>         record a concern. It blocks approval until resolved
  resolve <ref> <id> --how <text> --by <name>
  recipient <ref> <email> --by <name>      change the recipient. It withdraws any approval
  approve <ref> --version <n> --recipient <email> --by <name> [--read-all]   --read-all: you read every section of an AI-written draft
  export <ref> --outbox <dir>              prepare the approved note once, as a file. It is NOT sent
  delivered <ref> confirmed|uncertain|not_sent --by <name> [--note <text>]
  response <ref> feedback|followup|conversation|no_response <text> --by <name>
  effort <ref> <minutes> --by <name>       founder minutes spent on this request
  compare <ref>                            what Influzer built, what the founder wrote, what was approved
  followups                                delivered requests with permission, 7 or more days ago, not yet followed up
  summary                                  counts for the learning checkpoint

Retention (90 days after the reply; see docs/assessment/PUBLIC_BETA_RETENTION.md):
  retention-status                         what is due for deletion, overdue replies, and manual steps still open
  purge --dry-run                          show what the next purge would delete. Changes nothing
  purge --confirm [--by <name>]            delete every request that is due, with its files
  delete-request <ref> --dry-run           show what deleting one request would remove. Changes nothing
  delete-request <ref> --confirm --by <name> [--reason customer_request|withdrawn]
                                           delete one request now, whatever its status, at the person's request
  find --email <addr>                      the references that hold this address (to answer a deletion request)
  verify-deletion <ref> [--email <addr>]   check a deletion: database, files, manual steps (exit 0 only when complete)
  confirm-manual <ref> mailbox|copies --by <name>
                                           record a manual deletion step you have done
  backup --out <file>                      a consistent copy of the whole database, for before a deploy or init`;

function parse(argv) {
  const flags = {}; const rest = [];
  for (let i = 0; i < argv.length; i += 1) {
    if (['--all', '--create', '--dry-run', '--confirm', '--read-all'].includes(argv[i])) flags[argv[i].slice(2)] = true;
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
  const where = path.resolve(file);
  const opener = openDb || require('../services/businessBeta/db').openFile;
  const isFile = fs.existsSync(where) && fs.statSync(where).isFile();
  if (command === 'init') {
    if (!isFile && (fs.existsSync(where) || !flags.create)) { out(`No database file at ${where}. Nothing was created. init adds the beta tables to an existing database; add --create to make a new file on purpose.`); return 1; }
    const created = !isFile;
    const fresh = await opener(where, { create: created });
    await applyBusinessBetaSchema(fresh);
    out(`Database: ${where}`);
    out(`${created ? 'Created this file and added' : 'Added'} the business beta tables (migration 003). Existing tables were not changed.`);
    return 0;
  }
  if (command === 'backup') {
    if (!isFile) { out(`No database file at ${where}. Nothing was copied.`); return 1; }
    if (!flags.out) { out('backup needs --out <file>, a new file'); return 1; }
    const target = path.resolve(flags.out);
    if (fs.existsSync(target)) { out(`${target} already exists. Nothing was copied. Choose a new file name.`); return 1; }
    fs.mkdirSync(path.dirname(target), { recursive: true, mode: 0o700 });
    const source = await opener(where, { create: false });
    // VACUUM INTO writes one consistent copy while the site keeps running. Space freed by deletions is not copied.
    await run(source, 'VACUUM INTO ?', [target]);
    fs.chmodSync(target, 0o600);
    out(`Database: ${where}`);
    out(`Backup written: ${target} (${fs.statSync(target).size} bytes). It holds personal data: keep it private and delete it after ${retention.BACKUP_DAYS} days.`);
    return 0;
  }
  if (!isFile) { out(`No database file at ${where}. Nothing was opened or changed. Check --db: it must be the existing site database. To add the beta tables to a database on purpose, run init.`); return 1; }
  const db = await opener(where, { create: false });
  try { await checkBusinessBetaSchema(db); } catch (err) {
    out(`${where} is not a business beta database: ${err.message}. Nothing was changed. If it is the right database, add the tables on purpose with init.`);
    return 1;
  }
  out(`Database: ${where}`);
  if (await applyRetentionSchema(db)) out('Added the deletion log table (migration 004). Nothing else was changed.');
  const by = flags.by;
  // A destructive command must name the database on the command line, not only through BUSINESS_BETA_DB.
  const destructive = (command === 'purge' || command === 'delete-request') && flags.confirm;
  if (destructive && !flags.db) { out(`${command} --confirm needs --db <file> on the command line, so the database is named on purpose. Nothing was deleted.`); return 1; }
  const show = (value) => out(typeof value === 'string' ? value : JSON.stringify(value, null, 1));
  const ref = args[0];
  switch (command) {
    case 'status': show(await store.intakeState(db)); return 0;
    case 'pause': { await store.pause(db, now); const state = await store.intakeState(db); show(`Intake paused in ${where}. ${state.open} of ${state.maxOpen} slots in use. The page now shows the full message before asking for anything.`); return 0; }
    case 'resume': { await store.resume(db, now); const state = await store.intakeState(db); show(`Intake reopened in ${where}, up to the capacity limit. ${state.open} of ${state.maxOpen} slots in use.`); return 0; }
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
    case 'close': show(`Now ${await store.closeRequest(db, ref, { note: flags.note || '', by, now })}. Its capacity slot is free, and its history is kept.`); return 0;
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
      fs.writeFileSync(flags.out, `${JSON.stringify({ reference: row.reference, read_only_intake_sheet: parsedSheet, based_on_version: latest ? latest.version : null, draft }, null, 2)}\n`, { mode: 0o600 });
      await store.recordFile(db, row.reference, 'draft', flags.out, { now });
      show(`Wrote ${flags.out}. Edit only "draft", then run: save ${row.reference} ${flags.out} --by <name>`);
      return 0;
    }
    case 'save': {
      const content = JSON.parse(fs.readFileSync(args[1], 'utf8'));
      if (!Object.prototype.hasOwnProperty.call(content, 'based_on_version')) { out(`${args[1]} does not say which version it was based on. Nothing was saved. Make a fresh file with: draft ${ref} --out <file>`); return 1; }
      show(await store.saveDraft(db, ref, content.draft, { by, basedOn: content.based_on_version, now }));
      return 0;
    }
    case 'concern': await store.addConcern(db, ref, args[1], { by, now }); show('Concern recorded. Approval is blocked until it is resolved.'); return 0;
    case 'resolve': await store.resolveConcern(db, ref, args[1], { by, how: flags.how, now }); show('Concern resolved.'); return 0;
    case 'recipient': await store.setRecipient(db, ref, args[1], { by, now }); show('Recipient changed. Any approval was withdrawn.'); return 0;
    case 'approve': show(await store.approve(db, ref, { version: Number(flags.version), recipient: flags.recipient, by, now, readAll: Boolean(flags['read-all']) })); return 0;
    case 'export': {
      if (!flags.outbox) { out('export needs --outbox <dir>'); return 1; }
      const prepared = await store.prepareDelivery(db, ref, { now });
      fs.mkdirSync(flags.outbox, { recursive: true, mode: 0o700 });
      const target = path.join(flags.outbox, `${prepared.reference}-v${prepared.version}-d${prepared.delivery_id}.txt`);
      fs.writeFileSync(target, `To: ${prepared.recipient}\nSubject: ${prepared.subject}\n\n${prepared.body}`, { flag: 'wx', mode: 0o600 });
      await store.recordFile(db, prepared.reference, 'export', target, { now });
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
    case 'retention-status': show(await retention.retentionStatus(db, { now })); return 0;
    case 'purge': {
      if (Boolean(flags['dry-run']) === Boolean(flags.confirm)) { out('purge needs exactly one of --dry-run (show what is due) or --confirm (delete it). Nothing was deleted.'); return 1; }
      const result = await retention.purge(db, { by: by || 'retention purge', now, dryRun: Boolean(flags['dry-run']) });
      show(result);
      if (flags['dry-run']) out(result.due ? `${result.due} request(s) are due. Nothing was deleted. To delete them: purge --confirm` : 'Nothing is due. Nothing was deleted.');
      else out(`${result.done.filter((item) => item.deleted).length} deleted, ${result.failed.length} failed.${result.failed.length ? ' Fix the problem shown and run purge --confirm again: it continues where it stopped.' : ''} For each deleted request, do the manual steps and record them with confirm-manual.`);
      return result.failed.length ? 1 : 0;
    }
    case 'delete-request': {
      const reason = flags.reason || 'customer_request';
      if (!['customer_request', 'withdrawn'].includes(reason)) { out('--reason is customer_request (the default) or withdrawn. Expired requests are deleted with purge.'); return 1; }
      if (!flags.confirm) {
        show(await retention.deleteRequest(db, ref, { reason, by: by || 'preview', now, dryRun: true }));
        out(`Nothing was deleted. To delete it: delete-request ${String(ref || '').toUpperCase()} --confirm --by <name>`);
        return flags['dry-run'] ? 0 : 1;
      }
      const result = await retention.deleteRequest(db, ref, { reason, by, now });
      show(result);
      out(result.already ? `${result.reference} was already deleted on ${result.deleted_at}. Nothing more was changed.` : `${result.reference} is deleted from the database. Now do the manual steps, then run: verify-deletion ${result.reference}`);
      return 0;
    }
    case 'verify-deletion': {
      const result = await retention.verifyDeletion(db, ref, { email: flags.email, dbFile: where, now });
      show(result);
      out(result.verdict);
      return result.code;
    }
    case 'find': show(await retention.findByEmail(db, flags.email)); return 0;
    case 'confirm-manual': await retention.confirmManual(db, ref, args[1], { by, now }); show(`Recorded: ${args[1]} done for ${String(ref).toUpperCase()}. Run verify-deletion ${String(ref).toUpperCase()} to check the whole deletion.`); return 0;
    default: out(HELP); return 1;
  }
}

module.exports = { main };
if (require.main === module) main(process.argv.slice(2)).then((code) => { process.exitCode = code; }, (error) => { console.error(error.message); process.exitCode = 1; });
