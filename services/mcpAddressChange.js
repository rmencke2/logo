'use strict';

/**
 * Stored check results are kept per listing, not per address. When a listing gets another
 * address, its manual row says so in `address_change`, and older results no longer count.
 *
 * { from, at }        changed on the site. The daily check runs on GitHub and still tests `from`,
 *                     so none of its results are about this listing. Badges and alerts check live.
 * { at, in_git: true } the daily check tests the current address, so its results count from `at` on.
 */

const fs = require('fs');
const path = require('path');

const MANUAL_PATH = path.join(__dirname, '..', 'data', 'mcp-servers-manual.json');
const LOOK_AGAIN_MS = 5000;

let cache = { key: '', lookedAt: 0, bySlug: new Map() };

function changesBySlug(now = Date.now()) {
  if (cache.key && now - cache.lookedAt < LOOK_AGAIN_MS) return cache.bySlug;
  try {
    const st = fs.statSync(MANUAL_PATH);
    const key = `${st.mtimeMs}:${st.size}`;
    if (key !== cache.key) {
      const rows = JSON.parse(fs.readFileSync(MANUAL_PATH, 'utf8')).servers || [];
      const bySlug = new Map(rows.filter((row) => row.address_change && !row.hidden)
        .map((row) => [String(row.slug).toLowerCase(), row.address_change]));
      cache = { key, lookedAt: now, bySlug };
    }
    cache.lookedAt = now;
  } catch {
    // No file, or half written: keep what we know and look again next time.
    return cache.bySlug;
  }
  return cache.bySlug;
}

function clearAddressChanges() {
  cache = { key: '', lookedAt: 0, bySlug: new Map() };
}

function addressChangeOf(slug) {
  return changesBySlug().get(String(slug || '').trim().toLowerCase()) || null;
}

/** Is a result that was stored for this listing about the address it has now? */
function storedResultCounts(slug, checkedAt) {
  const change = addressChangeOf(slug);
  if (!change) return true;
  return Boolean(change.in_git) && Date.parse(checkedAt) > Date.parse(change.at);
}

/** What the row should say after an edit. */
function nextAddressChange(known, before, after, now = new Date()) {
  if (before === after) return known || null;
  const pending = known && !known.in_git;
  // Back at the address the daily check tests. Results from before now can be about the other one.
  if (pending && known.from === after) return { at: now.toISOString(), in_git: true };
  return { from: pending ? known.from : before, at: now.toISOString() };
}

module.exports = { addressChangeOf, storedResultCounts, nextAddressChange, clearAddressChanges };
