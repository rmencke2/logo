'use strict';

const fs = require('fs');
const path = require('path');
const sqlite3 = require('sqlite3');

const MIGRATION_ID = '001_commercial_slice';
const MIGRATIONS = [
  ['001_commercial_slice', fs.readFileSync(path.join(__dirname, '..', 'scripts', 'migrations', '001_commercial_slice.sql'), 'utf8')],
  ['002_assessment_versions', fs.readFileSync(path.join(__dirname, '..', 'scripts', 'migrations', '002_assessment_versions.sql'), 'utf8')],
];

function connect(file) {
  return new Promise((resolve, reject) => {
    const db = new sqlite3.Database(file, (err) => (err ? reject(err) : resolve(db)));
  });
}

function run(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function onRun(err) {
      if (err) reject(err);
      else resolve({ lastID: this.lastID, changes: this.changes });
    });
  });
}

function get(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => (err ? reject(err) : resolve(row || null)));
  });
}

function all(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => (err ? reject(err) : resolve(rows || [])));
  });
}

function exec(db, sql) {
  return new Promise((resolve, reject) => {
    db.exec(sql, (err) => (err ? reject(err) : resolve()));
  });
}

async function openDatabase(file) {
  const db = await connect(file);
  await run(db, 'PRAGMA foreign_keys = ON');
  return db;
}

function closeDatabase(db) {
  return new Promise((resolve, reject) => {
    db.close((err) => (err ? reject(err) : resolve()));
  });
}

async function applyCommercialSchema(db) {
  for (const [id, sql] of MIGRATIONS) {
    await exec(db, sql);
    await run(
      db,
      `INSERT INTO commercial_schema_migrations (id, applied_at)
       VALUES (?, ?)
       ON CONFLICT(id) DO NOTHING`,
      [id, new Date().toISOString()],
    );
  }
}

module.exports = {
  MIGRATION_ID,
  openDatabase,
  closeDatabase,
  applyCommercialSchema,
  run,
  get,
  all,
};
