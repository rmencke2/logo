'use strict';

// A file that only grows and that several processes can share. Each line holds the digest of the line before it, and a second file holds the last digest.
// This finds damage and careless edits. Someone who rewrites both files is found only by comparing them with a witness elsewhere.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const sha = (text) => crypto.createHash('sha256').update(text).digest('hex');
const pause = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
function syncDir(dir) { const handle = fs.openSync(dir, 'r'); try { fs.fsyncSync(handle); } finally { fs.closeSync(handle); } }

function openJournal(dir, { name, wait_ms: waitMs = 5000 }) {
  const file = path.join(dir, `${name}.jsonl`);
  const head = path.join(dir, 'head.json');
  const lock = path.join(dir, `${name}.lock`);
  fs.mkdirSync(dir, { recursive: true });

  function readAll() {
    const exists = fs.existsSync(file);
    if (exists !== fs.existsSync(head) && !(exists && !fs.existsSync(head) && fs.readFileSync(file, 'utf8').split('\n').length === 2)) throw new Error(`The ${name} is damaged: one of its two files is missing`);
    if (!exists) return [];
    const text = fs.readFileSync(file, 'utf8');
    if (text && !text.endsWith('\n')) throw new Error(`The ${name} is damaged: the last line is cut off`);
    let last = '';
    const events = text.split('\n').filter(Boolean).map((line, index) => {
      let row;
      try { row = JSON.parse(line); } catch { throw new Error(`The ${name} is damaged at line ${index + 1}`); }
      const { digest, ...rest } = row;
      if (rest.seq !== index + 1 || rest.previous !== last || digest !== sha(JSON.stringify(rest))) throw new Error(`The ${name} is damaged at line ${index + 1}`);
      last = digest;
      return row;
    });
    if (fs.existsSync(head)) {
      const saved = JSON.parse(fs.readFileSync(head, 'utf8'));
      // The line is written before the head, so a crash can leave the head exactly one line behind. Anything else means lines were lost.
      const at = events[saved.seq - 1];
      if (!at || at.digest !== saved.digest || events.length - saved.seq > 1) throw new Error(`The ${name} is damaged: lines are missing`);
    }
    return events;
  }

  function append(events, body) {
    const rest = { seq: events.length + 1, at: new Date().toISOString(), previous: events.at(-1)?.digest || '', ...body };
    const row = { ...rest, digest: sha(JSON.stringify(rest)) };
    const handle = fs.openSync(file, 'a');
    try { fs.writeSync(handle, `${JSON.stringify(row)}\n`); fs.fsyncSync(handle); } finally { fs.closeSync(handle); }
    const next = `${head}.${process.pid}`;
    const other = fs.openSync(next, 'w');
    try { fs.writeSync(other, JSON.stringify({ seq: row.seq, digest: row.digest })); fs.fsyncSync(other); } finally { fs.closeSync(other); }
    fs.renameSync(next, head);
    syncDir(dir);
    events.push(row);
    return row;
  }

  // One process at a time reads, decides, and writes. A lock left by a crash is never broken automatically. That needs a person.
  return function locked(work) {
    const until = Date.now() + waitMs;
    let handle = null;
    while (handle == null) {
      try { handle = fs.openSync(lock, 'wx'); } catch (error) {
        if (error.code !== 'EEXIST') throw error;
        if (Date.now() > until) throw new Error(`The ${name} is locked. Another process is using it, or one stopped while writing. A person must check before anything else happens.`);
        pause(5);
      }
    }
    try { fs.writeSync(handle, String(process.pid)); const events = readAll(); return work(events, (body) => append(events, body)); } finally { fs.closeSync(handle); fs.unlinkSync(lock); }
  };
}

module.exports = { openJournal };
