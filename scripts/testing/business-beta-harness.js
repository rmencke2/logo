'use strict';

// Test-only helpers for the business-assessment beta. Nothing here is loaded by the server.
//
// 1. A network guard that allows loopback only, so the tests can drive the real Express routes over HTTP and nothing else.
// 2. A database: node-sqlite3 when it is installed. Without it, a bridge to Python's built-in SQLite, with the same
//    callback API (run/get/all/exec, this.lastID, this.changes) on one connection, so the real SQL runs on a real file.
//    Each call opens its own connection, so two calls on one file behave like two processes. Both wait up to 5 s for a lock.
// 3. A renderer: the `ejs` package when it is installed. Without it, a minimal stand-in for the EJS subset the views use
//    (<% %>, <%= %>, <%- %>, <%# %>, include). The real package is the authority, and the test says which one ran.
const net = require('net');
const tls = require('tls');
const dns = require('dns');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const attempts = [];
function guardLoopback() {
  const loop = (host) => host == null || ['127.0.0.1', 'localhost', '::1'].includes(String(host));
  const original = net.Socket.prototype.connect;
  net.Socket.prototype.connect = function connect(...args) {
    const options = typeof args[0] === 'object' && args[0] !== null ? args[0] : { port: args[0], host: typeof args[1] === 'string' ? args[1] : undefined };
    if (options.path || loop(options.host)) return original.apply(this, args);
    attempts.push(`net:${options.host}`);
    throw new Error(`Test tried to reach ${options.host}`);
  };
  tls.connect = () => { attempts.push('tls'); throw new Error('Test tried TLS'); };
  dns.lookup = (host, ...rest) => { const done = rest.pop(); if (loop(host)) return done(null, '127.0.0.1', 4); attempts.push(`dns:${host}`); return done(new Error(`Test tried DNS for ${host}`)); };
  globalThis.fetch = async () => { attempts.push('fetch'); throw new Error('Test tried fetch'); };
  for (const name of Object.keys(process.env)) if (/API_KEY|SECRET|STRIPE|SMTP|RESEND|ALLOW_MODEL_SPEND|LIVE_BILLING/i.test(name)) delete process.env[name];
  return attempts;
}

const PYTHON = `
import sqlite3, sys, json
db = sqlite3.connect(sys.argv[1], isolation_level=None, check_same_thread=False, timeout=5.0)
db.execute('PRAGMA foreign_keys = ON')
for line in sys.stdin:
    msg = json.loads(line)
    out = {'id': msg['id']}
    try:
        if msg['op'] == 'exec':
            db.executescript(msg['sql'])
        else:
            cur = db.execute(msg['sql'], msg.get('params') or [])
            names = [c[0] for c in (cur.description or [])]
            rows = [dict(zip(names, r)) for r in cur.fetchall()]
            if msg['op'] == 'get': out['row'] = rows[0] if rows else None
            elif msg['op'] == 'all': out['rows'] = rows
            else: out['lastID'] = cur.lastrowid; out['changes'] = cur.rowcount
    except Exception as e:
        out['error'] = str(e)
    sys.stdout.write(json.dumps(out) + '\\n'); sys.stdout.flush()
`;

function pythonDatabase(file) {
  const child = spawn('python3', ['-I', '-c', PYTHON, file], { stdio: ['pipe', 'pipe', 'inherit'] });
  const waiting = new Map();
  let next = 0; let buffer = '';
  child.stdout.on('data', (chunk) => {
    buffer += chunk;
    let at;
    while ((at = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, at); buffer = buffer.slice(at + 1);
      const msg = JSON.parse(line); const done = waiting.get(msg.id); waiting.delete(msg.id); done(msg);
    }
  });
  const send = (op, sql, params, callback) => {
    const id = (next += 1);
    const clean = (params || []).map((value) => (typeof value === 'boolean' ? Number(value) : value));
    waiting.set(id, callback);
    child.stdin.write(`${JSON.stringify({ id, op, sql, params: clean })}\n`);
  };
  const fail = (msg) => (msg.error ? Object.assign(new Error(`SQLITE_ERROR: ${msg.error}`), { code: /UNIQUE/.test(msg.error) ? 'SQLITE_CONSTRAINT' : 'SQLITE_ERROR' }) : null);
  return {
    engine: 'python-sqlite3 bridge (test only)',
    run(sql, params, callback) { send('run', sql, params, (msg) => callback.call({ lastID: msg.lastID, changes: msg.changes }, fail(msg))); },
    get(sql, params, callback) { send('get', sql, params, (msg) => callback(fail(msg), msg.row)); },
    all(sql, params, callback) { send('all', sql, params, (msg) => callback(fail(msg), msg.rows)); },
    exec(sql, callback) { send('exec', sql, [], (msg) => callback(fail(msg))); },
    close(callback) { child.stdin.end(); child.on('close', () => callback && callback(null)); },
  };
}

async function openTestDatabase(file) {
  try {
    const sqlite3 = require('sqlite3');
    const db = await new Promise((resolve, reject) => { const handle = new sqlite3.Database(file, (err) => (err ? reject(err) : resolve(handle))); });
    db.configure('busyTimeout', 5000); // the same wait as services/businessBeta/db.js openFile
    db.engine = 'node-sqlite3';
    return db;
  } catch (err) {
    if (err.code !== 'MODULE_NOT_FOUND') throw err;
    return pythonDatabase(file);
  }
}

// ---------- Renderer ----------
const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&#34;', "'": '&#39;' }[char]));
function compileMini(source, file, views) {
  let code = 'let __out = "";\n';
  const parts = source.split(/(<%[#=-]?[\s\S]*?[-_]?%>)/);
  for (const part of parts) {
    const tag = /^<%([#=-]?)([\s\S]*?)[-_]?%>$/.exec(part);
    if (!tag) { code += `__out += ${JSON.stringify(part)};\n`; continue; }
    const [, kind, body] = tag;
    if (kind === '#') continue;
    if (kind === '=') code += `__out += __escape(${body});\n`;
    else if (kind === '-') code += `__out += (${body});\n`;
    else code += `${body}\n`;
  }
  code += 'return __out;';
  // eslint-disable-next-line no-new-func
  const fn = new Function('locals', '__escape', 'include', `with (locals) {\n${code}\n}`);
  return (locals) => fn(locals, escapeHtml, (name, data = {}) => renderMini(path.join(path.dirname(file), `${name}.ejs`), { ...locals, ...data }, views));
}
function renderMini(file, locals, views) { return compileMini(fs.readFileSync(file, 'utf8'), file, views)(locals); }

function viewEngine() {
  try {
    const ejs = require('ejs');
    return { name: 'ejs', engine: ejs.renderFile };
  } catch (err) {
    if (err.code !== 'MODULE_NOT_FOUND') throw err;
    return { name: 'mini-ejs stand-in (test only)', engine: (file, locals, callback) => { try { callback(null, renderMini(file, locals)); } catch (error) { callback(error); } } };
  }
}

module.exports = { guardLoopback, attempts, openTestDatabase, viewEngine, renderMini, escapeHtml };
