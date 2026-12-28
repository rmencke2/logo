'use strict';

/** robots.txt rules (RFC 9309): the most specific group for our agent, the longest matching path wins. */

function parseRobots(text) {
  const groups = [];
  let group = null;
  let readingAgents = false;
  for (const raw of String(text || '').slice(0, 500000).split(/\r\n|\r|\n/)) {
    const match = /^\s*([a-z-]+)\s*:\s*(.*?)\s*$/i.exec(raw.replace(/#.*/, ''));
    if (!match) continue;
    const key = match[1].toLowerCase();
    if (key === 'user-agent') {
      if (!readingAgents) {
        group = { agents: [], rules: [] };
        groups.push(group);
      }
      readingAgents = true;
      group.agents.push(match[2].toLowerCase().replace(/\/.*/, '')); // some files add our version
    } else if (key === 'allow' || key === 'disallow') {
      readingAgents = false;
      if (group && match[2]) group.rules.push({ allow: key === 'allow', path: match[2] });
    }
  }
  return groups;
}

/** `*` matches anything and a final `$` the end. Done without RegExp, so a hostile file cannot make it slow. */
function pathMatches(pattern, path) {
  const anchored = pattern.endsWith('$');
  const parts = (anchored ? pattern.slice(0, -1) : pattern).split('*');
  if (!path.startsWith(parts[0])) return false;
  let at = parts[0].length;
  for (let i = 1; i < parts.length; i += 1) {
    if (anchored && i === parts.length - 1) {
      return path.length - parts[i].length >= at && path.endsWith(parts[i]);
    }
    const found = path.indexOf(parts[i], at);
    if (found < 0) return false;
    at = found + parts[i].length;
  }
  return !anchored || at === path.length;
}

/** @param {string} path path and query of the page */
function isAllowed(groups, agent, path) {
  const name = agent.toLowerCase();
  let mine = groups.filter((group) => group.agents.includes(name));
  if (!mine.length) mine = groups.filter((group) => group.agents.includes('*'));
  let best = null;
  for (const rule of mine.flatMap((group) => group.rules)) {
    if (!pathMatches(rule.path, path)) continue;
    if (!best || rule.path.length > best.path.length || (rule.path.length === best.path.length && rule.allow)) best = rule;
  }
  return !best || best.allow;
}

module.exports = { parseRobots, isAllowed };
