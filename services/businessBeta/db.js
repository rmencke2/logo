'use strict';

// Promise helpers over a node-sqlite3 style handle (run/get/all/exec with callbacks), the same shape as services/commercialDb.js.
// sqlite3 is required only when a file is opened, so this module loads without it.
const fs = require('fs');
const path = require('path');

const MIGRATION = ['003_business_beta', path.join(__dirname, '..', '..', 'scripts', 'migrations', '003_business_beta.sql')];

const run = (db, sql, params = []) => new Promise((resolve, reject) => { db.run(sql, params, function onRun(err) { if (err) reject(err); else resolve({ lastID: this.lastID, changes: this.changes }); }); });
const get = (db, sql, params = []) => new Promise((resolve, reject) => { db.get(sql, params, (err, row) => (err ? reject(err) : resolve(row || null))); });
const all = (db, sql, params = []) => new Promise((resolve, reject) => { db.all(sql, params, (err, rows) => (err ? reject(err) : resolve(rows || []))); });
const exec = (db, sql) => new Promise((resolve, reject) => { db.exec(sql, (err) => (err ? reject(err) : resolve())); });

const applied = new WeakSet();
async function applyBusinessBetaSchema(db) {
  if (applied.has(db)) return;
  await exec(db, fs.readFileSync(MIGRATION[1], 'utf8'));
  await run(db, 'INSERT INTO business_beta_migrations (id, applied_at) VALUES (?, ?) ON CONFLICT(id) DO NOTHING', [MIGRATION[0], new Date().toISOString()]);
  applied.add(db);
}

function openFile(file) {
  const sqlite3 = require('sqlite3');
  return new Promise((resolve, reject) => { const db = new sqlite3.Database(file, (err) => (err ? reject(err) : resolve(db))); });
}

module.exports = { run, get, all, exec, applyBusinessBetaSchema, openFile, MIGRATION };
