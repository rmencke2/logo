'use strict';

/**
 * Listings in data/mcp-servers-manual.json live in git, and a deploy starts from that file.
 * When a field is changed on the site, the row remembers in `edited` what the field was before:
 * { description: <hash of the text in git> }. A deploy keeps the change as long as git still has
 * that text. When git gets another text, git wins.
 *
 * The server address has its own rules: see services/mcpAddressChange.js.
 */

const crypto = require('crypto');

// What an owner can change in the form. Not "official", "featured", stars or the icon: those are
// ours to decide, and "official" raises a listing in the ranking.
const FIELDS = ['name', 'description', 'category', 'transport', 'github_url', 'docs_url', 'install_command', 'tools', 'pricing'];
const ADDRESS_FIELDS = new Set(['transport', 'install_command']);

/** The form sends tools as lines of name and description, so other details of a tool are no change. */
function comparable(field, value) {
  if (field === 'tools') {
    return (Array.isArray(value) ? value : []).map((tool) => [String(tool.name || '').trim(), String(tool.description || '').trim()]);
  }
  if (field === 'pricing') return value ? Object.entries(value).filter(([, v]) => v != null && v !== '').sort(([a], [b]) => (a < b ? -1 : 1)) : '';
  return String(value ?? '').trim();
}

const hashOf = (field, row) => crypto.createHash('sha256').update(JSON.stringify(comparable(field, row[field]))).digest('hex').slice(0, 16);

/** The new `edited` of a row after an edit, or null when it is the same as in git. */
function noteEdits(before, after) {
  const edited = { ...before.edited };
  for (const field of FIELDS) {
    const now = hashOf(field, after);
    if (!edited[field] && now !== hashOf(field, before)) edited[field] = hashOf(field, before);
    if (edited[field] === now) delete edited[field];
  }
  return Object.keys(edited).length ? edited : null;
}

/**
 * Put the edits of the server's row back into the row from git. Returns the fields that were kept.
 * `git` is that row as it is in git, when `row` was already changed.
 */
function mergeEdits(row, server, { git = row, gitAddressWins = false } = {}) {
  const original = { ...git };
  const kept = {};
  for (const field of FIELDS) {
    const from = server.edited?.[field];
    if (!from || (gitAddressWins && ADDRESS_FIELDS.has(field))) continue;
    const inGit = hashOf(field, original);
    if (inGit !== from || inGit === hashOf(field, server)) continue;
    if (server[field] === undefined) delete row[field];
    else row[field] = server[field];
    kept[field] = from;
  }
  // How the tools were checked belongs to the tools.
  if (kept.tools) { if (server.listing_check) row.listing_check = server.listing_check; else delete row.listing_check; }
  // A row copied from the server into git can carry an old note.
  delete row.edited;
  if (Object.keys(kept).length) row.edited = kept;
  return Object.keys(kept);
}

module.exports = { noteEdits, mergeEdits };
