'use strict';

/**
 * Invented websites, one for each state the site page must handle. Used by the tests and the local preview only.
 * None of these is in the catalog.
 */

const { applyTrust } = require('../../services/webmcp/webmcpScorer');

const LIVE = { status: 'verified_live', checked_at: '2026-12-28T06:00:00Z', tools_found: 1 };
const tool = (name, extra = {}) => ({
  name,
  description: `Shows ${name.replace(/[_-]/g, ' ')}.`,
  kind: 'answer',
  annotations: { readOnlyHint: true },
  input_schema: { type: 'object', properties: { query: { type: 'string', description: 'What to look for.' } }, required: ['query'] },
  implementation_type: 'imperative',
  page_url: '/',
  ...extra,
});

function site(host, tools, extra = {}) {
  return {
    host,
    name: host,
    canonical_url: `https://${host}/`,
    description: 'An example website for tests.',
    category: 'Developer Tools',
    category_slug: 'developer-tools',
    verification_status: 'unverified',
    implementation: 'imperative',
    first_seen_at: '2026-11-05T00:00:00Z',
    last_seen_at: '2026-12-28T00:00:00Z',
    tools,
    tool_count: tools.length,
    ...extra,
  };
}

const LONG = 'averyveryverylongsubdomainnamewithoutanybreaks-0123456789abcdefghij';
const many = Array.from({ length: 300 }, (_, i) => tool(`tool_${i}`, {
  page_url: `/area-${i % 12}/`,
  kind: i % 3 ? 'answer' : 'act',
  annotations: i % 3 ? { readOnlyHint: true } : undefined,
}));

const vendor = (extra) => ({ domain: 'example.com', href: '/vendors/example.com', total: 2, mcp: [], webmcp: [], ...extra });

/** @returns {Record<string, { site: object, liveCheck: object, relatedSurfaces?: object }>} */
function siteStates() {
  return {
    'no-score': { site: site('no-score.example', [tool('search')]), liveCheck: { status: 'not_checked' } },
    'no-tools': { site: site('no-tools.example', []), liveCheck: { status: 'not_detected', checked_at: '2026-12-28T06:00:00Z' } },
    'one-tool': { site: applyTrust(site('one-tool.example', [tool('search')])), liveCheck: LIVE },
    'hundreds-of-tools': { site: applyTrust(site('hundreds.example', many)), liveCheck: LIVE },
    'long-names': {
      site: applyTrust(site(`${LONG}.example`, [
        tool('a_tool_name_that_goes_on_and_on_without_any_space_or_break_to_help_the_browser_wrap_it_0123456789'),
        tool('search'),
      ], { description: `${'Unbreakable'.repeat(12)} and then normal words.` })),
      liveCheck: LIVE,
    },
    'no-description': { site: applyTrust(site('no-description.example', [tool('search', { description: '' })], { description: '' })), liveCheck: LIVE },
    'not-responding': { site: applyTrust(site('gone.example', [tool('search')])), liveCheck: { status: 'unreachable', checked_at: '2026-12-28T06:00:00Z' } },
    claimed: { site: applyTrust(site('claimed.example', [tool('search')])), liveCheck: LIVE, claimed: true },
    'also-on-mcp': {
      site: applyTrust(site('both.example', [tool('search')])),
      liveCheck: LIVE,
      relatedSurfaces: vendor({ mcp: [{ name: 'Example MCP', href: '/mcp/example', tool_count: 3, status: 'Working', checked_on: '2026-12-29' }] }),
    },
  };
}

module.exports = { siteStates };
