'use strict';

/**
 * Removes keys and tokens from what an owner pastes, before it is saved, logged or shown back.
 * It rather removes too much than too little: an owner can type a harmless value again.
 */

const HIDDEN = '<removed>';
const URL_HIDDEN = '{key}';

const SECRET_NAME = /(?:api[-_]?key|access[-_]?key|private[-_]?key|key|token|secret|passw(?:or)?d|pwd|auth|authorization|credential|bearer|session|signature|sig|jwt|cookie|code)$/i;
const KNOWN_TOKEN = /(?:\bsk-[\w-]{8,}|\b[sr]k_(?:live|test)_\w{8,}|\bgh[pousr]_\w{16,}|\bgithub_pat_\w{16,}|\bglpat-[\w-]{12,}|\bxox[a-z]-[\w-]{8,}|\bnpm_\w{16,}|\bpypi-[\w-]{16,}|\bhf_\w{16,}|\bAKIA[A-Z\d]{12,}|\bAIza[\w-]{20,}|\bya29\.[\w-]{10,}|\beyJ[\w-]{8,}\.[\w-]{8,}(?:\.[\w-]*)?|\bsntry[\w]*_[\w=]{12,}|\bshp(?:at|ss|ca)_\w{12,}|\bSG\.[\w-]{10,}\.[\w-]{10,})/;
const KNOWN_TOKENS = new RegExp(KNOWN_TOKEN.source, 'g');

/** A long value without a readable shape. Package names, words and versions are not. */
function looksRandom(value) {
  const text = String(value || '');
  if (KNOWN_TOKEN.test(text)) return true;
  if (/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(text)) return true;
  if (text.length < 20 || !/^[\w+/=.~-]+$/.test(text) || !/\d/.test(text) || !/[a-z]/i.test(text)) return false;
  if (/^[\da-f]{32,}$/i.test(text)) return true;
  if (/[a-z]/.test(text) && /[A-Z]/.test(text)) return true;
  // Lower case and digits only: words joined by dashes are names, one long run is not.
  return Math.max(...text.split(/[-_./]/).map((part) => (/\d/.test(part) ? part.length : 0))) >= 20;
}

/** @returns {{ url: string, removed: boolean }} the address without login, secret query values, secret path parts and fragment */
function stripUrl(raw) {
  let url;
  try { url = new URL(raw); } catch { return { url: stripText(raw), removed: false }; }
  let removed = Boolean(url.username || url.password);
  url.username = '';
  url.password = '';
  if (url.hash) { removed ||= looksRandom(url.hash.slice(1)) || /=/.test(url.hash); url.hash = ''; }
  for (const [name, value] of [...url.searchParams]) {
    if (value && (SECRET_NAME.test(name) || looksRandom(value) || looksRandom(name))) { url.searchParams.delete(name); removed = true; } else if (!value && looksRandom(name)) { url.searchParams.delete(name); removed = true; }
  }
  const path = url.pathname.split('/').map((part) => {
    let plain = part;
    try { plain = decodeURIComponent(part); } catch { /* keep as it is */ }
    if (!looksRandom(plain)) return part;
    removed = true;
    return URL_HIDDEN;
  }).join('/');
  return { url: `${url.origin}${path}${url.search}`, removed };
}

/** Free text such as a description, a tool list or a README excerpt. */
function stripText(raw) {
  return String(raw ?? '')
    .replace(/\b(Bearer|Basic)\s+[\w+/=.~-]{8,}/gi, `$1 ${HIDDEN}`)
    .replace(KNOWN_TOKENS, HIDDEN)
    .replace(/(https?:\/\/)[^\s/@"']+@/gi, '$1')
    .replace(/\b([\w-]*(?:api[-_]?key|token|secret|password|passwd))(["']?\s*[=:]\s*["']?)([^\s"',;}<]{6,})/gi, (all, name, mid, value) => (
      looksRandom(value) || /\d/.test(value) ? `${name}${mid}${HIDDEN}` : all));
}

/** Splits a command line into words the way a shell does. Nothing is ever run. */
function words(command) {
  const out = [];
  let word = null;
  let quote = '';
  const text = String(command || '').replace(/\\\r?\n/g, ' ');
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (quote) {
      if (c === quote) quote = '';
      else if (c === '\\' && quote === '"' && i + 1 < text.length) { i += 1; word += text[i]; } else word += c;
    } else if (c === '"' || c === "'") { quote = c; word ??= ''; } else if (c === '\\' && i + 1 < text.length) { i += 1; word = (word ?? '') + text[i]; } else if (/\s/.test(c)) {
      if (word !== null) out.push(word);
      word = null;
    } else word = (word ?? '') + c;
  }
  if (word !== null) out.push(word);
  return out;
}

const ENV = /^([A-Za-z_]\w*)=([\s\S]*)$/;
const ENV_FLAG = /^(?:-e|--env)$/;
const HEADER_FLAG = /^(?:-H|--header)$/i;
const FLAG = /^(--?[\w-]+)(?:=([\s\S]*))?$/;

/**
 * @param {string[]} args
 * @returns {{ args: string[], env: string[], removed: boolean }} env holds names only, never values
 */
function stripArgs(args) {
  const out = [];
  const env = [];
  let removed = false;
  const hide = (value) => { if (value) removed = true; return HIDDEN; };
  const named = (text) => {
    const [, name] = text.match(ENV) || [];
    if (!name) return null;
    env.push(name);
    if (text.length > name.length + 1) removed = true;
    return `${name}=${HIDDEN}`;
  };
  let started = false; // words before the program are environment values
  for (let i = 0; i < args.length; i += 1) {
    const arg = String(args[i]);
    const next = args[i + 1] === undefined ? undefined : String(args[i + 1]);
    if (!started && ENV.test(arg)) { out.push(named(arg)); continue; }
    if (arg !== 'env') started = true;
    if (ENV_FLAG.test(arg) && next !== undefined) {
      const kept = named(next);
      if (!kept && /^\w+$/.test(next)) env.push(next);
      out.push(arg, kept || (/^\w+$/.test(next) ? next : hide(next)));
      i += 1;
      continue;
    }
    if (HEADER_FLAG.test(arg) && next !== undefined) {
      const name = next.split(/[:=]/)[0].trim();
      out.push(arg, `${/^[\w-]{1,60}$/.test(name) ? name : 'Header'}: ${hide(next)}`);
      i += 1;
      continue;
    }
    const [, flag, inline] = arg.match(FLAG) || [];
    if (flag && SECRET_NAME.test(flag.replace(/^-+/, ''))) {
      if (inline !== undefined) out.push(`${flag}=${hide(inline)}`);
      else if (next !== undefined && !next.startsWith('-')) { out.push(flag, hide(next)); i += 1; } else out.push(flag);
      continue;
    }
    if (flag && inline !== undefined) {
      const kept = /^--?(?:env|e)$/.test(flag) ? named(inline) : null;
      out.push(`${flag}=${kept || stripWord(inline, hide)}`);
      continue;
    }
    if (ENV.test(arg) && SECRET_NAME.test(arg.split('=')[0])) { out.push(named(arg)); continue; }
    out.push(stripWord(arg, hide));
  }
  return { args: out, env: [...new Set(env)], removed };
}

function stripWord(word, hide) {
  if (/^[a-z][\w+.-]*:\/\//i.test(word)) {
    const clean = /^https?:/i.test(word) ? stripUrl(word) : { url: word.replace(/\/\/[^/@\s]+@/, `//${HIDDEN}@`), removed: /\/\/[^/@\s]+@/.test(word) };
    if (clean.removed) hide('x');
    return clean.url;
  }
  if (/@sha256:[\da-f]{64}$/i.test(word)) return word; // an image digest is public
  if (looksRandom(word)) return hide(word);
  const text = stripText(word);
  if (text !== word) hide('x');
  return text;
}

const quoteWord = (word) => (/^[\w@%+=:,./{}<>^~*-]+$/.test(word) ? word : `"${word.replace(/(["\\])/g, '\\$1')}"`);
const joinArgs = (args) => args.map(quoteWord).join(' ');

module.exports = { HIDDEN, looksRandom, stripUrl, stripText, stripArgs, joinArgs, words };
