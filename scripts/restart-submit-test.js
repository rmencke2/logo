'use strict';

/**
 * Starts the count of the submit test again from now. Needed when a page of that test changed, such as with the pre-filled field.
 * It moves one date. No visit, submission or decision is deleted; the report leaves out what is older than the date.
 *
 *   node scripts/restart-submit-test.js            shows what would change
 *   node scripts/restart-submit-test.js --apply    changes it
 *
 * The app keeps the date in memory: switch the test off on /admin/submit-test before, and on again after.
 */

require('dotenv').config({ path: require('node:path').join(__dirname, '..', '.env') }); // DB_PATH may be there
const { database, get, run } = require('../services/submitFlow/db');

async function restart({ apply = false, now = new Date() } = {}) {
  const db = await database();
  const value = async (name) => (await get(db, 'SELECT value FROM submit_flow_settings WHERE name = ?', [name]))?.value || null;
  const before = { on: (await value('on')) === '1', startedAt: await value('started_at') };
  if (!before.startedAt) return { ...before, changed: false, message: 'The submit test never started. There is nothing to restart.' };
  if (before.on) return { ...before, changed: false, message: `The submit test is on (started ${before.startedAt}). Switch it off on /admin/submit-test first, then run this again.` };
  if (!apply) return { ...before, changed: false, message: `Would move the start from ${before.startedAt} to now. Run again with --apply to do it.` };
  await run(db, "UPDATE submit_flow_settings SET value = ?, changed_at = ?, changed_by = 'restart-script' WHERE name = 'started_at'", [now.toISOString(), now.toISOString()]);
  return { ...before, changed: true, message: `The count starts at ${now.toISOString()} (before: ${before.startedAt}). Now switch the test on again on /admin/submit-test.` };
}

module.exports = { restart };
if (require.main === module) restart({ apply: process.argv.includes('--apply') }).then((result) => { console.log(`Database: ${process.env.DB_PATH || 'logo_generator.db (default)'}`); console.log(result.message); process.exit(0); }, (err) => { console.error(err.message); process.exit(1); });
