#!/usr/bin/env node
'use strict';

/**
 * Put the recipes in content/recipes into the database, without a restart.
 *
 * publish-content.sh runs this on the server after it copies the files. A recipe
 * that has not changed is left alone. An edited one gets a new revision, so its
 * address, reactions and reports stay. Recipes unpublished by an admin stay that way,
 * and recipes written by anyone but Influzer are never touched.
 *
 * Usage: node scripts/publish-recipes.js [--check]   (--check only validates the files)
 *
 * Prints the path of each recipe it published. Everything else goes to stderr.
 */

const fs = require('node:fs');
const path = require('node:path');

console.log = console.error; // database.js logs to stdout, which is kept for the paths
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });

const {
  validateRecipePayload, createRecipe, updateRecipeDraft, approvePending, loadRevision, _internals: { dbGet, dbRun },
} = require('../services/mcpRecipeService');

const DIR = process.env.RECIPES_DIR || path.join(__dirname, '..', 'content', 'recipes');
const AUTHOR_EMAIL = 'recipes@influzer.ai';

function readRecipes() {
  const problems = [];
  const recipes = fs.readdirSync(DIR).filter((f) => f.endsWith('.json')).sort().map((file) => {
    try {
      const recipe = JSON.parse(fs.readFileSync(path.join(DIR, file), 'utf8'));
      const { errors, data } = validateRecipePayload(recipe);
      if (!/^[a-z0-9]+(-[a-z0-9]+)*\.json$/.test(file) || recipe.slug !== path.basename(file, '.json')) errors.push('The slug must match the file name');
      const unknown = (recipe.server_slugs || []).filter((s) => !data.server_slugs.includes(s));
      if (unknown.length) errors.push(`Not in the directory: ${unknown.join(', ')}`);
      errors.forEach((e) => problems.push(`${file}: ${e}`));
      return { file, slug: recipe.slug, data };
    } catch (err) {
      problems.push(`${file}: ${err.message}`);
      return null;
    }
  });
  if (problems.length) throw new Error(`Nothing was published.\n${problems.join('\n')}`);
  return recipes;
}

/** The parts of a recipe a reader sees, in a form that can be compared. */
function fingerprint(recipe) {
  const { blocks, ...rest } = recipe;
  const keys = ['title', 'summary', 'use_case', 'prerequisites', 'permissions', 'expected_result', 'sample_output', 'troubleshooting',
    'source_repo_url', 'last_tested_at', 'tested_client_versions', 'tested_server_versions'];
  return JSON.stringify([
    keys.map((k) => rest[k] || ''), Number(rest.author_reports_tested), rest.compatible_clients, rest.server_slugs, rest.site_hosts,
    blocks.map((b) => [b.block_type, b.title || '', b.body, b.language || '']),
  ]);
}

async function publishOne(db, authorId, { slug, data }) {
  const existing = await dbGet(db, 'SELECT * FROM recipes WHERE slug = ?', [slug]);
  if (!existing) {
    const created = await createRecipe(db, authorId, data, { submit: true });
    await dbRun(db, 'UPDATE recipes SET slug = ? WHERE id = ?', [slug, created.id]);
    await approvePending(db, created.id, authorId);
    return true;
  }
  if (existing.author_user_id !== authorId) throw new Error(`${slug}: someone else already has a recipe at this address`);
  if (existing.status === 'unpublished') {
    console.error(`${slug}: unpublished by an admin, so it was left alone`);
    return false;
  }
  const live = await loadRevision(db, existing.published_revision_id);
  if (live && existing.status === 'published' && fingerprint(live) === fingerprint(data)) return false;
  await updateRecipeDraft(db, existing.id, authorId, data, { submit: true });
  await dbRun(db, 'UPDATE recipes SET slug = ? WHERE id = ?', [slug, existing.id]);
  await approvePending(db, existing.id, authorId);
  return true;
}

async function main() {
  const recipes = readRecipes();
  if (process.argv.includes('--check')) return;
  const file = path.resolve(process.env.DB_PATH || path.join(__dirname, '..', 'logo_generator.db'));
  if (!fs.existsSync(file)) throw new Error(`There is no database at ${file}`);
  const db = await require('../database').getDatabase();
  db.db.configure('busyTimeout', 10000); // the running app uses the same file
  const author = await dbGet(db, 'SELECT id FROM users WHERE email = ?', [AUTHOR_EMAIL]);
  if (!author) throw new Error('The Influzer recipe author is missing. Run scripts/seed-mcp-recipes.js once');
  const published = [];
  await dbRun(db, 'BEGIN IMMEDIATE');
  try {
    for (const recipe of recipes) if (await publishOne(db, author.id, recipe)) published.push(recipe.file);
    await dbRun(db, 'COMMIT');
  } catch (err) {
    await dbRun(db, 'ROLLBACK');
    throw err;
  }
  for (const name of published) process.stdout.write(`content/recipes/${name}\n`);
}

main().then(() => process.exit(0), (err) => { console.error(`ERROR: ${err.message}`); process.exit(1); });
