'use strict';

/**
 * Removes keys and tokens from what an owner pastes, before it is saved, logged or shown back.
 * Commands and addresses keep only the parts that we know are harmless. An owner can type a harmless value again.
 * Every pattern here has a limited length: the text comes from strangers and can be long.
 */

const HIDDEN = '<removed>';
const URL_HIDDEN = '{key}';
const VALUE = '<value>'; // taken out, though nothing says that it was a key

const SECRET_NAME = /(?:key|token|secret|pass|passwd|password|pwd|pw|pat|auth|authorization|credentials?|bearer|session|signature|sig|jwt|cookie|code)$/i;
const KNOWN_TOKEN = /(?:\bsk-[\w-]{8,}|\b[sr]k_(?:live|test)_\w{8,}|\bwhsec_\w{8,}|\bgh[pousr]_\w{16,}|\bgithub_pat_\w{16,}|\bglpat-[\w-]{12,}|\bdckr_pat_[\w-]{8,}|\bxox[a-z]-[\w-]{8,}|\blin_(?:api|oauth)_\w{8,}|\bnpm_\w{16,}|\bpypi-[\w-]{16,}|\bhf_\w{16,}|\bAKIA[A-Z\d]{12,}|\bAIza[\w-]{20,}|\bya29\.[\w-]{10,}|(?<![\w-])eyJ[\w-]{8,2000}\.[\w-]{8,}(?:\.[\w-]*)?|\bsntry\w{0,20}_[\w=]{12,}|\bshp(?:at|ss|ca)_\w{12,}|\bSG\.[\w-]{10,200}\.[\w-]{10,}|\d{6,12}:[\w-]{30,})/;
const KNOWN_TOKENS = new RegExp(KNOWN_TOKEN.source, 'g');
/** Query values that say which part of a server is meant. All others can be a key. */
const HARMLESS_QUERY = /^(?:version|v|region|lang|locale|transport|mode|format|features|toolsets?|tools|read_?only|team)$/i;
/** These can name something private, so only plain words stay. */
const PLAIN_QUERY = /^(?:project|workspace|org|env|environment|app|client|plugin|server|profile|namespace|category|type)$/i;
const KEY_IN_PATH = /^(?:api[-_]?key|access[-_]?key|auth[-_]?token|access[-_]?token|key|token|secret|password|pass|pat)$/i;

/** A long value without a readable shape. Package names, words and versions are not. */
function looksRandom(value) {
  const text = String(value || '').slice(0, 5000);
  if (KNOWN_TOKEN.test(text)) return true;
  if (/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(text)) return true;
  if (text.length < 20 || !/^[\w+/=.~-]+$/.test(text) || !/\d/.test(text) || !/[a-z]/i.test(text)) return false;
  if (/^[\da-f]{32,}$/i.test(text)) return true;
  if (/[a-z]/.test(text) && /[A-Z]/.test(text)) return true;
  // Lower case and digits only: words joined by dashes are names, one long run is not.
  return Math.max(...text.split(/[-_./]/).map((part) => (/\d/.test(part) ? part.length : 0))) >= 20;
}

/** Letters and digits that take turns, such as abc123def456 */
const mixed = (text) => /^[a-z\d]{10,}$/i.test(text) && (text.match(/\d(?=[a-z])|[a-z](?=\d)/gi) || []).length >= 3;

/** One path part without a readable shape: letters without end, or capitals, small letters and digits together. */
const randomPart = (text) => looksRandom(text) || mixed(text) || /^[a-z]{28,}$/i.test(text) || (/^[a-z\d]{14,}$/i.test(text) && /[a-z]/.test(text) && /[A-Z]/.test(text) && /\d/.test(text));

/** @returns {{ url: string, removed: boolean }} the address without login, fragment, secret path parts and all query values that are not known to be harmless */
function stripUrl(raw) {
  let url;
  try { url = new URL(raw); } catch { return { url: stripText(raw), removed: false }; }
  let removed = Boolean(url.username || url.password);
  url.username = '';
  url.password = '';
  if (url.hash) { removed ||= looksRandom(url.hash.slice(1)) || /=/.test(url.hash); url.hash = ''; }
  for (const [name, value] of [...url.searchParams]) {
    if (HARMLESS_QUERY.test(name) && /^[\w,.-]{1,60}$/.test(value) && !looksRandom(value) && !mixed(value)) continue;
    if (PLAIN_QUERY.test(name) && /^[a-z]{1,20}(?:-[a-z]{1,20}){0,3}$/.test(value)) continue;
    url.searchParams.delete(name);
    if (value || looksRandom(name)) removed = true;
  }
  let before = '';
  const path = url.pathname.split('/').map((part) => {
    let plain = part.split(';')[0];
    if (plain !== part) removed = true;
    const kept = plain;
    try { plain = decodeURIComponent(plain); } catch { /* keep as it is */ }
    const [, name, value] = plain.match(/^([\w-]{1,60})[=:](.+)$/) || [];
    const afterName = (KEY_IN_PATH.test(before) && /\d/.test(plain) && plain.length >= 8) || (KEY_IN_PATH.test(name || '') && value);
    before = plain;
    if (!randomPart(plain) && !(value && randomPart(value)) && !afterName) return kept;
    removed = true;
    return URL_HIDDEN;
  }).join('/');
  return { url: `${url.origin}${path}${url.search}`, removed };
}

/** An address inside a text. Other schemes, such as postgres://, mostly hold a login. */
function stripAddress(address) {
  if (!/^https?:/i.test(address)) return /[@?;]/.test(address) ? `${address.slice(0, address.indexOf('://') + 3)}${HIDDEN}` : address;
  const clean = stripUrl(address);
  return clean.removed ? clean.url : address;
}

const NAMED_VALUE = /(?<![\w-])((?:[\w-]{0,60}?(?:api[-_ ]?key|token|secret|password|passwd|pwd))|(?:[\w-]{0,60}[_-])?(?:key|pass))(["']?\s{0,5}[=:]\s{0,5}["']?)([^\s"',;}<]{4,})/gi;
const TOOL_VERB = /^(?:get|set|list|create|add|new|update|delete|remove|reset|rotate|revoke|refresh|read|write|put|decode|encode|verify|validate|check|generate|change|search|find|count|describe|store|save|fetch)[_-]/i;

/** "password: hunterpass" is a password. "reset_password: Resets the password" and "max_token: 4096" are not. */
function isNamedSecret(name, mid, value, after) {
  if (/^(?:true|false|null|none|string|number|boolean|required|optional)[.)]?$/i.test(value)) return false;
  if (/^\d{1,7}$/.test(value) && /max|min|limit|count|num/i.test(name)) return false;
  if (/\d/.test(value) || looksRandom(value)) return true;
  if (TOOL_VERB.test(name) || /^(?:[\w-]*[_-])?(?:key|pass)$/i.test(name)) return false;
  return mid.includes('=') || /^["',;}\s]{0,3}(?:\n|$)/.test(after); // one word at the end of its line
}

/** Free text such as a description, a tool list or a README excerpt. */
function stripText(raw) {
  const text = String(raw ?? '');
  return text
    .replace(/-----BEGIN [A-Z ]{0,40}-----[\s\S]*?(?:-----END [A-Z ]{0,40}-----|$)/g, HIDDEN)
    .replace(/(?<![a-z\d+.-])(?!https?:)[a-z][a-z\d+.-]{1,20}:\/\/[^\s"'`<>]{1,2000}/gi, stripAddress)
    .replace(/(?<![a-z\d+.-])https?:\/\/[^\s"'`<>()[\]|]{1,2000}/gi, stripAddress)
    .replace(KNOWN_TOKENS, HIDDEN)
    .replace(/\b(authorization["']?\s{0,5}[=:]\s{0,5}["']?)(?:[a-z]{1,20}\s{1,5})?([^\s"'<]{4,})/gi, (all, name, value) => (/^(?:bearer|basic|token|header|required|optional)[.,;)]?$/i.test(value) ? all : `${name}${HIDDEN}`))
    .replace(/\b((?:set-)?cookie\s{0,5}:\s{0,5})[^\s"'<=]{1,60}=[^\n"'<]{1,500}/gi, `$1${HIDDEN}`)
    .replace(/\b(Bearer|Basic|Token)\s{1,5}([\w+/=.~-]{8,})/gi, (all, name, value) => (/\d|[a-z][A-Z]/.test(value) ? `${name} ${HIDDEN}` : all))
    .replace(NAMED_VALUE, (all, name, mid, value, at, whole) => (isNamedSecret(name, mid, value, whole.slice(at + all.length, at + all.length + 8)) ? `${name}${mid}${HIDDEN}` : all))
    .replace(/(?<![\w-])[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}(?![\w-])/gi, HIDDEN)
    .replace(/(?<!\w)[\da-f]{32,}(?!\w)/gi, HIDDEN);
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

const ENV = /^([A-Za-z_]\w{0,80})=([\s\S]*)$/;
const HARMLESS_VALUE = /^(?:\d{1,5}|true|false|yes|no|on|off|stdio|sse|https?|streamable-?http|latest|info|debug|warn|error|http-only|sse-only|http-first|sse-first|localhost|127\.0\.0\.1|0\.0\.0\.0)$/i;
const FLAG = /^(--[a-z][a-z\d-]{0,40})(?:=([\s\S]*))?$/i;
/** Flags whose values are choices or public packages */
const CHOICE_FLAG = /^--(?:browser|transport|mode|caps|toolsets?|tools|features|with|log-level|python|region|format|device)$/i;
const SHORT_FLAG = /^-[a-z]{1,3}$/i;
const SCRIPT = /^(?:[\w.@-]+[\\/]|[a-z]:\\|[\\/])*([\w.-]{1,80}\.(?:[cm]?js|ts|py|jar|sh|rb|php|dll))$/i;

/**
 * Keeps the program, its flags, the package and values that say nothing. Every other value becomes <removed>.
 * @param {string[]} args
 * @param {Map<string, string>} [known] words that name the public package, and how to write them
 * @returns {{ args: string[], env: string[], removed: boolean }} env holds names only, never values
 */
function stripArgs(args, known = new Map()) {
  const out = [];
  const env = [];
  let removed = false;
  const hide = () => { removed = true; return HIDDEN; };
  const drop = () => { removed = true; return VALUE; };
  const named = (text) => {
    const [, name, value] = text.match(ENV) || [];
    if (!name || looksRandom(name)) return null;
    env.push(name);
    if (value) removed = true;
    return `${name}=${HIDDEN}`;
  };
  const header = (text) => { const name = text.split(/[:=]/)[0].trim(); removed = true; return `${/^[a-z][a-z-]{0,40}$/i.test(name) ? name : 'Header'}: ${HIDDEN}`; };
  /** @param {boolean} loose a word that no flag asked for, such as "run" or "serve" */
  const value = (word, loose) => {
    if (known.has(word)) { removed ||= known.get(word) !== word; return known.get(word); }
    if (HARMLESS_VALUE.test(word) || word === '.') return word;
    if (looksRandom(word)) return hide();
    if (/^(?:jsr|npm):(?:@[\w-]{1,40}\/)?[a-z][\w.-]{0,60}(?:@[\d.^~]{1,20})?(?:\/[a-z-]{1,30})?$/i.test(word)) return word;
    const [, git = '', address] = word.match(/^(git\+)?(https?:\/\/[\s\S]+)$/i) || [];
    if (address) { const clean = stripUrl(address); removed ||= clean.removed; return `${git}${clean.url}`; }
    const [, script] = word.match(SCRIPT) || [];
    if (script && !looksRandom(script)) return /^[./\\]*(?:[a-z_-]{1,30}\/){0,4}[\w.-]+$/.test(word) && !word.startsWith('/') ? word : script; // no folders of someone's computer
    if (loose && /^(?:[a-z]{1,20}(?:-[a-z]{1,20}){0,3}|\/c)$/.test(word)) return word;
    if (loose && /^github\.com\/[\w.-]{1,40}\/[\w./-]{1,100}(?:@(?:latest|v[\d.]{1,20}))?$/.test(word) && !looksRandom(word.split('/').pop())) return word;
    if (ENV.test(word)) return named(word) || hide();
    return drop();
  };
  let program = false; // words before the program are environment values
  for (let i = 0; i < args.length; i += 1) {
    const arg = String(args[i]);
    const next = args[i + 1] === undefined ? undefined : String(args[i + 1]);
    const isFlag = (word) => FLAG.test(word) || SHORT_FLAG.test(word) || word === '--';
    if (!program) {
      if (ENV.test(arg)) { out.push(named(arg) || hide()); continue; }
      program = arg !== 'env';
      const file = arg.split(/[\\/]/).pop();
      out.push(/^[\w.-]{1,60}$/.test(file) && !looksRandom(file) ? file : value(arg, false));
      continue;
    }
    const joined = arg.match(/^-e([A-Za-z_]\w*=[\s\S]*)$/);
    if (joined) { out.push('-e', named(joined[1]) || hide()); continue; }
    if (/^-H./.test(arg)) { out.push('-H', header(arg.slice(2))); continue; }
    if (arg === '--') { out.push(arg); continue; }
    const [, flag = SHORT_FLAG.test(arg) ? arg : '', inline] = arg.match(FLAG) || [];
    if (!flag) { out.push(arg.startsWith('-') ? hide() : value(arg, true)); continue; }
    const given = inline ?? (next !== undefined && !(isFlag(next)) ? next : undefined);
    if (given === undefined) { out.push(flag); continue; }
    let kept;
    if (/^(?:-e|--env)$/.test(flag)) {
      if (/^[A-Za-z_]\w{0,60}$/.test(given) && !looksRandom(given)) { env.push(given); kept = given; } else kept = named(given) || hide();
    } else if (/^(?:-H|--header)$/i.test(flag)) kept = header(given);
    else if (SECRET_NAME.test(flag)) kept = hide();
    else if (flag === '-m' && /^[a-z][a-z_.]{0,60}$/i.test(given)) kept = given; // python -m notes_mcp
    else if (inline === undefined && SHORT_FLAG.test(flag) && /^-(?:y|i|it|q)$/.test(flag)) kept = value(given, true); // takes no value
    else if (inline === undefined && /^--(?:rm|yes|init|quiet|interactive)$/.test(flag)) kept = value(given, true);
    else if (CHOICE_FLAG.test(flag) && /^[a-z\d][\w.,=@~-]{0,60}$/i.test(given) && !looksRandom(given) && !mixed(given)) kept = given;
    else kept = value(given, false);
    if (inline !== undefined) out.push(`${flag}=${kept}`); else { out.push(flag, kept); i += 1; }
  }
  return { args: out, env: [...new Set(env)], removed };
}

const quoteWord = (word) => (/^[\w@%+=:,./{}<>^~*-]+$/.test(word) ? word : `"${word.replace(/(["\\])/g, '\\$1')}"`);
const joinArgs = (args) => args.map(quoteWord).join(' ');

module.exports = { HIDDEN, looksRandom, stripUrl, stripText, stripArgs, joinArgs, words };
