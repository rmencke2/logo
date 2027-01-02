'use strict';

/**
 * The recipe files are valid, and publishing them adds, updates and skips the right ones.
 * Uses a temporary database and folder.
 */

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'publish-recipes-'));
const DB_PATH = path.join(tmp, 'test.db');
const RECIPES_DIR = path.join(tmp, 'recipes');
process.env.DB_PATH = DB_PATH;
const script = path.join(__dirname, 'publish-recipes.js');
const content = path.join(__dirname, '..', 'content', 'recipes');
const run = (env = {}, ...args) => spawnSync(process.execPath, [script, ...args], { encoding: 'utf8', env: { ...process.env, DB_PATH, RECIPES_DIR, ...env } });

const { getDatabase } = require('../database');
const { initializeRecipeTables, getPublishedRecipeBySlug, unpublishRecipe, _internals: { dbRun, dbGet } } = require('../services/mcpRecipeService');

async function main() {
  const check = run({ RECIPES_DIR: content }, '--check');
  assert.equal(check.status, 0, check.stderr);
  console.log('ok: every file in content/recipes is valid');

  assert.equal(run({ DB_PATH: path.join(tmp, 'none.db'), RECIPES_DIR: content }).status, 1);
  assert.ok(!fs.existsSync(path.join(tmp, 'none.db')));
  console.log('ok: a missing database is an error, not a new one');

  const db = await getDatabase();
  await initializeRecipeTables(db);
  for (const email of ['recipes@influzer.ai', 'someone@example.com']) {
    await dbRun(db, "INSERT INTO users (email, provider, name, email_verified) VALUES (?, 'local', 'n', 1)", [email]);
  }
  fs.cpSync(content, RECIPES_DIR, { recursive: true });
  const files = fs.readdirSync(RECIPES_DIR).filter((f) => f.endsWith('.json')).sort();
  const file = files[0];
  const slug = path.basename(file, '.json');
  const read = () => JSON.parse(fs.readFileSync(path.join(RECIPES_DIR, file), 'utf8'));
  const write = (change) => fs.writeFileSync(path.join(RECIPES_DIR, file), JSON.stringify({ ...read(), ...change }));

  let r = run();
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(r.stdout.trim().split('\n'), files.map((f) => `content/recipes/${f}`));
  for (const f of files) assert.ok(await getPublishedRecipeBySlug(db, path.basename(f, '.json')));
  console.log('ok: new recipes are published at the address in the file name');

  r = run();
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout, '');
  console.log('ok: a second run changes nothing');

  const before = await dbGet(db, 'SELECT id, published_at FROM recipes WHERE slug = ?', [slug]);
  write({ title: 'A different title for the same recipe' });
  r = run();
  assert.equal(r.stdout, `content/recipes/${file}\n`, r.stderr);
  const after = await dbGet(db, 'SELECT id, published_at FROM recipes WHERE slug = ?', [slug]);
  assert.deepEqual(after, before);
  assert.equal((await getPublishedRecipeBySlug(db, slug)).revision.title, 'A different title for the same recipe');
  console.log('ok: an edited recipe is updated in place');

  const good = read();
  write({ title: 'Another new title for this', server_slugs: ['no-such-server-anywhere'] });
  r = run();
  assert.equal(r.status, 1);
  assert.match(r.stderr, /Nothing was published[\s\S]*no-such-server-anywhere/);
  write(good);
  console.log('ok: one bad file stops everything and says why');

  await unpublishRecipe(db, before.id, 1);
  write({ title: 'Edited after it was unpublished' });
  r = run();
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout, '');
  assert.ok(!(await getPublishedRecipeBySlug(db, slug)));
  console.log('ok: a recipe unpublished by an admin stays unpublished');

  await dbRun(db, 'UPDATE recipes SET author_user_id = (SELECT id FROM users WHERE email = ?) WHERE id = ?', ['someone@example.com', before.id]);
  r = run();
  assert.equal(r.status, 1);
  assert.match(r.stderr, /someone else/);
  console.log('ok: a recipe by someone else is never touched');
}

main().then(() => 0, (err) => { console.error(err); return 1; }).then((code) => { fs.rmSync(tmp, { recursive: true, force: true }); process.exit(code); });
