'use strict';

/** Turns step 2 into the same submission record that the old form writes, and puts it in the same review queue. */

const { describeInput, findExisting, defaults } = require('./checks');
const { detectInput } = require('./detect');
const { labelFor, LABELS } = require('./labels');
const { parseToolList, formatToolList, line } = require('./text');
const { stripText } = require('./secrets');
const { readCheck } = require('./store');
const net = require('node:net');
const { isPublic } = require('../webmcp/publicProxy');

const EMAIL = /^[^\s@<>"',;:\\]+@[^\s@<>"',;:\\]+\.[a-z\d-]{2,}$/i;
const text = (value, max) => (typeof value === 'string' ? value : '').slice(0, max);
const safeUrl = (value) => (/^https?:\/\//i.test(value || '') ? value : '');

function siteCategories() {
  const { categories = [] } = require('../../data/webmcp-categories.json');
  return categories.map((item) => item.name || item);
}
const mcpCategories = () => [...require('../mcpDirectoryService').getMcpCategories(), 'Other'];
const categoriesFor = (type) => (type === 'website' ? siteCategories() : mcpCategories());

/** Our own result for this check, with the tools of a finished scan. */
async function loadCheck(id) {
  const check = await readCheck(id);
  if (!check?.scanId) return check;
  const scan = await require('../webmcp/scanStore').getScan(check.scanId);
  const tools = scan?.status === 'completed' ? (scan.result?.tools || []).map((tool) => ({ name: line(tool.name, 128), description: line(tool.description, 500) })) : [];
  return tools.length ? { ...check, outcome: 'scanned', tools } : check;
}

/** Checks that did not find out what it is */
const UNREAD = new Set(['unreachable', 'busy', 'failed', 'unknown', 'private']);
const INTERNAL_NAME = /(?:^|\.)(?:localhost|local|internal|intranet|lan|home|corp|test|example|invalid)\.?$/i;
/** By its name only: nothing is contacted. */
function isPublicAddress(address) {
  const host = new URL(address).hostname.replace(/^\[|\]$/g, '');
  return net.isIP(host) ? isPublic(host) : host.includes('.') && !INTERNAL_NAME.test(host);
}

/** Fills the gaps of a check with a link that the owner added by hand. */
function withLink(check, link, errors) {
  if (!link) return check;
  const found = detectInput(link);
  if (found.type === 'repo') return { ...check, type: check.type === 'unknown' ? 'repo' : check.type, githubUrl: found.url };
  if (found.type === 'local' && found.package) return { ...check, type: check.type === 'unknown' ? 'local' : check.type, transport: check.transport === 'unknown' ? 'stdio' : check.transport, package: check.package || found.package, command: check.command || found.command };
  if (found.type === 'url') {
    if (isPublicAddress(found.url)) return { ...check, docsUrl: check.docsUrl || found.url.replace(/^http:/i, 'https:') };
    errors.link = 'This address is not public. Use a repository, a package or a docs page.';
    return check;
  }
  errors.link = 'Write a link such as https://github.com/owner/repo, or a package name.';
  return check;
}

const hasReference = (check) => Boolean((check.url && check.outcome !== 'private') || check.githubUrl || check.docsUrl || check.package);

/** @returns {Promise<{ errors?: object, existing?: object, payload?: object }>} errors: one sentence for each field */
async function prepareSubmission(body, { deps: overrides } = {}) {
  const errors = {};
  const stored = await loadCheck(body.checkId);
  let check = stored && stored.outcome !== 'choose' ? stored : describeInput(text(body.input, 20000), { choice: Number(body.choice) });
  // A finished check has looked the address up and dropped a private one. Without it, only the name can be judged.
  const lookedUp = check === stored && !['busy', 'failed', 'by_hand'].includes(check.outcome);
  if (check.url && !lookedUp && !isPublicAddress(check.url)) check = { ...check, type: 'unknown', url: '', transport: 'unknown', outcome: 'private' };
  check = withLink(check, text(body.link, 500).trim(), errors);
  // Nothing was read, so what the owner says it is counts.
  if (body.kind === 'website' && check.type !== 'website' && (!stored || UNREAD.has(check.outcome))) {
    check = { ...check, type: 'website', transport: 'unknown', url: check.type === 'remote' && check.url ? check.url : check.docsUrl, docsUrl: '', package: null, command: '' };
    if (!check.url) errors.link ||= 'Write the address of the website, such as https://www.example.com.';
  }

  const name = line(text(body.name, 400), 200);
  const description = line(text(body.description, 8000), 2000);
  const email = text(body.email, 254).trim().toLowerCase();
  const category = text(body.category, 80);
  const pasted = parseToolList(stripText(text(body.tools, 60000)));
  if (!name) errors.name = 'Write the name people know it by.';
  if (description.length < 20) errors.description = 'Say in one sentence what it does. Use at least 20 characters.';
  if (!categoriesFor(check.type).includes(category)) errors.category = 'Choose the category that fits best.';
  if (!EMAIL.test(email)) errors.email = 'Write an email address, such as you@company.com. We use it to tell you when the listing is live.';
  if (pasted.error) errors.tools = pasted.error;
  if (!errors.link && !hasReference(check)) errors.link = 'Add one public link, so that a person can check it: a repository, a package or a docs page.';
  if (Object.keys(errors).length) return { errors };

  const deps = defaults(overrides);
  const another = body.another === true;
  const existing = check.type === 'remote' ? findExisting({ url: check.url }, deps)
    : check.type === 'local' ? findExisting({ package: check.package }, deps)
      : check.type === 'repo' ? (another ? { listings: [] } : findExisting({ githubUrl: check.githubUrl }, deps)) : { listings: [] };
  if (existing.listings.length && !(another && existing.by === 'repository')) return { existing };

  const { label, tools } = labelFor(check, pasted.tools);
  const website = check.type === 'website';
  const packagePage = check.packageUrl || (check.package?.type === 'npm' ? `https://www.npmjs.com/package/${check.package.name}` : check.package?.type === 'pypi' ? `https://pypi.org/project/${check.package.name}/` : '');
  const notes = [
    `Checked: ${LABELS[label].text} (${check.type}, ${check.outcome}).`,
    check.env?.length ? `Needs: ${check.env.join(', ')}.` : '', check.license ? `License: ${check.license}.` : '', check.version ? `Version: ${check.version}.` : '',
    check.folder ? `Folder: ${check.folder}.` : '', check.removed ? 'Keys or other values were removed from what the owner pasted.' : '', /[{}]/.test(check.url) ? 'The address held a private key, so it cannot be published as it is.' : '',
  ].filter(Boolean).join(' ');
  return {
    payload: {
      submitterEmail: email, submitterName: '', serverName: name,
      suggestedSlug: name.toLowerCase().replace(/[^a-z\d]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'server',
      description, category, transport: check.transport, githubUrl: safeUrl(check.githubUrl), docsUrl: safeUrl(check.docsUrl), primaryUrl: safeUrl(check.url) || packagePage,
      ...(check.command ? { install_command: check.command } : {}),
      setupInstructions: check.command ? `Command: ${check.command}` : '', additionalNotes: notes, stars: check.stars ? String(check.stars) : '', official: false,
      tools, toolsFormatted: formatToolList(tools), testAccount: null,
      variant: 'b', detectedType: check.type, check: { label, at: String(check.checkedAt).slice(0, 10) }, newsletterOptIn: body.newsletter === true,
      ...(website ? { kind: 'webmcp', siteUrl: check.url, githubUrl: safeUrl(check.githubUrl), scanId: check.outcome === 'scanned' ? check.scanId : null } : {}),
    },
  };
}

module.exports = { prepareSubmission, loadCheck, categoriesFor, siteCategories, mcpCategories, EMAIL };
