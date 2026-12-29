'use strict';

/** How a listing was checked. A label never says that a server is safe. */

const LABELS = Object.freeze({
  live_tested: { text: 'Live tested', style: 'checked', help: 'We connected to the server and read its tool list. We did not call any tool.' },
  scanned: { text: 'Scanned', style: 'checked', help: 'We opened the public pages and read the tools they offer.' },
  from_owner: { text: 'Tool list from owner', style: 'owner', help: 'The person who submitted the listing gave us the tool list.' },
  from_source: { text: 'From source code', style: 'neutral', help: 'We read the public repository. We did not run the server.' },
  login_not_tested: { text: 'Login needed, not tested', style: 'login', help: 'The server asks for a login, so we could not read its tools.' },
  not_tested: { text: 'Not tested', style: 'neutral', help: 'We could not check this server ourselves.' },
});

/** Only these can be listed without tools. */
const WITHOUT_TOOLS = new Set(['login_not_tested', 'not_tested']);

const toolNames = (tools) => (Array.isArray(tools) ? tools : []).map((tool) => tool?.name).filter(Boolean).sort();
const sameTools = (a, b) => JSON.stringify(toolNames(a)) === JSON.stringify(toolNames(b));

/**
 * @param {object|null} check the stored result of our own check, never what the browser says about it
 * @param {object[]} pasted tools the owner typed or pasted
 * @returns {{ label: string, tools: object[] }}
 */
function labelFor(check, pasted = []) {
  const own = check?.tools || [];
  if (own.length && ['answered', 'scanned'].includes(check.outcome)) return { label: check.outcome === 'answered' ? 'live_tested' : 'scanned', tools: own };
  if (pasted.length) {
    const known = new Set(toolNames(own));
    const fromSource = check?.type === 'repo' && pasted.every((tool) => known.has(tool.name));
    return { label: fromSource ? 'from_source' : 'from_owner', tools: pasted };
  }
  return { label: check?.outcome === 'needs_login' ? 'login_not_tested' : 'not_tested', tools: [] };
}

/** For the public listing. Null when a listing has no label, or one we do not know. */
function publicLabel(check) {
  const label = LABELS[check?.label];
  return label ? { ...label, key: check.label, date: String(check.at || '').slice(0, 10) } : null;
}

module.exports = { LABELS, WITHOUT_TOOLS, labelFor, publicLabel, sameTools };
