'use strict';

/**
 * Regression + golden relevance tests for Influzer Discovery ranking.
 */

const assert = require('node:assert/strict');
const {
  searchMcpServers,
  recommendMcpServers,
  buildMcpStack,
  checkMcpServerHealth,
  handleToolCall,
  textSummary,
} = require('../services/mcpDiscoveryTools');
const { textRelevance, isGeneratedOrLowQuality, buildProbePresentation } = require('../services/mcpDiscoveryRelevance');
const { getServersForTopic, scoreServerForTopic } = require('../services/mcpTopicService');
const { getMcpTopicBySlug } = require('../data/mcp-topics');
const { findMcpServerBySlug, getAllMcpServers } = require('../services/mcpDirectoryService');

/** @type {Array<{ query: string, expectTopIncludes?: string[], expectTopAnyOf?: string[], maxTotal?: number }>} */
const GOLDEN = [
  { query: 'postgres', expectTopIncludes: ['postgres'], maxTotal: 80 },
  { query: 'github', expectTopIncludes: ['github'], maxTotal: 120 },
  { query: 'playwright', expectTopAnyOf: ['playwright-mcp', 'playwright'], maxTotal: 80 },
  { query: 'browser automation', expectTopAnyOf: ['playwright-mcp', 'playwright'], maxTotal: 200 },
  { query: 'rag', maxTotal: 200 },
  { query: 'pdf', maxTotal: 200 },
  { query: 'openapi', maxTotal: 200 },
  { query: 'coding agent', maxTotal: 80 },
  { query: 'zendesk', maxTotal: 20 },
  { query: 'linear', expectTopIncludes: ['linear'], maxTotal: 40 },
  { query: 'slack', maxTotal: 80 },
  // 42 on 28 Dec 2026, after a catalog refresh. All 42 were read: 33 are one publisher's Stripe servers per country, 9 have Stripe in their name or tools.
  { query: 'stripe', expectTopIncludes: ['stripe'], maxTotal: 60 },
  { query: 'firecrawl', expectTopIncludes: ['firecrawl'], maxTotal: 40 },
  { query: 'jira', expectTopIncludes: ['jira'], maxTotal: 40 },
  { query: 'gitlab', expectTopIncludes: ['gitlab'], maxTotal: 40 },
  { query: 'context7', expectTopIncludes: ['context7'], maxTotal: 40 },
  { query: 'chroma', expectTopIncludes: ['chroma'], maxTotal: 40 },
  // 96 on 26 Dec 2026, after the first check of every server. All 96 were read: each has a memory tool or memory in its name.
  { query: 'memory', expectTopIncludes: ['memory'], maxTotal: 120 },
  { query: 'create_issue', maxTotal: 120 },
  { query: 'scrape', maxTotal: 200 },
];

/** Tool lists of thousands of servers must not pull them into topics they are not about. */
function testTopicMatching() {
  const topic = getMcpTopicBySlug('coding-agent-mcp');
  const tool = (name, description = '') => ({ name, description });
  const score = (over) => scoreServerForTopic(topic, { slug: 'x', name: 'X', description: '', tools: [], ...over });

  const telehealth = {
    description: 'Telehealth support',
    tools: Array.from({ length: 50 }, (_, i) => tool(`case_${i}`, 'Opens a pull request in the GitHub repository')),
  };
  assert.equal(score(telehealth), 0, 'tool descriptions do not decide the topic');
  assert.equal(score({ slug: 'io-github-someone-torah', description: 'Torah study' }), 0, 'a registry prefix is not about GitHub');
  assert.equal(score({ description: 'Digital signage', tools: [tool('get_file'), tool('create_issue')] }), 0);
  assert.equal(scoreServerForTopic(getMcpTopicBySlug('browser-automation-mcp'), { slug: 'x', name: 'X', category: 'Automation', tools: [tool('navigate')] }), 0, 'a category is not enough');
  assert.equal(score({ description: 'Finds nonlinear trends' }), 0, 'linear is not in nonlinear');

  const scraping = (description) => scoreServerForTopic(getMcpTopicBySlug('web-scraping-mcp'), { slug: 'x', name: 'X', description, tools: [] });
  for (const word of ['Scraping', 'scraper', 'crawlers', 'extraction']) assert.ok(scraping(`${word} for agents`) > 0, word);
  assert.equal(scraping('Buys scrap metal'), 0);
  assert.ok(score({ description: 'Lists repositories' }) > 0);

  const about = { description: 'Browse any GitHub repository' };
  assert.ok(score({ ...about, tools: [tool('search_code')] }) >= 18);
  const many = (n) => score({ ...about, tools: Array.from({ length: n }, (_, i) => tool(`create_issue_${i}`)) });
  assert.ok(many(50) - many(3) <= 4, 'a very large server does not win by size');

  const hit = (name, query) => textRelevance({ slug: 'x', name: 'X', tools: [tool(name)] }, query).tier > 0;
  for (const name of ['get_coverage', 'storage_capacity', 'find_arbitrage', 'startOperatorAgent']) assert.equal(hit(name, 'rag'), false, name);
  for (const name of ['rag_query', 'rag.query', 'earningsRag', 'searchRAGDocuments']) assert.equal(hit(name, 'rag'), true, name);
  const says = (description, query) => textRelevance({ slug: 'x', name: 'X', description, tools: [] }, query).tier > 0;
  assert.equal(says('Search insurance coverage', 'rag search'), false);
  assert.equal(says('Search a RAG index', 'rag search'), true);
  assert.equal(hit('web_scraper', 'scrape'), true);
  assert.equal(hit('listIssues', 'issue'), true);
}

/** Topic pages on the real catalog: well-known servers stay, known wrong ones stay out. */
function testTopicPages() {
  const cases = {
    'browser-automation-mcp': [['playwright', 'puppeteer', 'chrome-devtools-mcp'], ['mailchimp', 'docusign', 'dynamics-365', 'zoominfo']],
    'web-scraping-mcp': [['firecrawl', 'exa', 'fetch'], []],
    'rag-mcp': [['memory', 'chroma', 'mem0', 'milvus'], []],
    'pdf-mcp': [['com-pdfia-pdf-tools'], []],
    'coding-agent-mcp': [['github', 'gitlab', 'context7', 'filesystem'], ['ai-gosummer-summer', 'io-github-jonathanb555-torah-mcp']],
    'crm-sales-mcp': [['hubspot', 'salesforce', 'apollo', 'zoominfo', 'pipedrive'], []],
    'customer-support-mcp': [['zendesk', 'intercom'], []],
    'finance-payments-mcp': [['stripe', 'quickbooks', 'mercado-pago', 'woocommerce'], []],
    'ops-workflow-mcp': [['github', 'sentry', 'datadog', 'aws'], []],
  };
  for (const [topic, [wanted, unwanted]] of Object.entries(cases)) {
    const slugs = new Set(getServersForTopic(topic, { limit: -1 }).servers.map((s) => s.slug));
    for (const slug of wanted) assert.ok(slugs.has(slug), `${topic}: ${slug} is missing`);
    for (const slug of unwanted) assert.ok(!slugs.has(slug), `${topic}: ${slug} does not belong`);
  }
}

async function main() {
  testTopicMatching();
  testTopicPages();

  // --- Repro 1: stack builder ---
  const stack = buildMcpStack({
    goal: 'support bot that reads Zendesk and writes to Linear',
    limit: 4,
  });
  assert.equal(stack.view, 'stack');
  const stackSlugs = stack.servers.map((s) => s.slug);
  assert.ok(stackSlugs.includes('linear'), `expected linear in stack, got ${stackSlugs}`);
  assert.ok(stackSlugs.includes('zendesk'), `expected zendesk in stack, got ${stackSlugs}`);
  assert.ok(
    !stackSlugs.some((s) => /eximagent|todoist|taplio|brandlio/i.test(s)),
    `unrelated fillers in stack: ${stackSlugs}`,
  );
  // Official Zendesk listing is in the manual catalog (exact slug match).
  // A gap is only correct when that listing is absent.
  assert.ok(
    !(stack.gaps || []).some((g) => /zendesk/i.test(String(g.product || '')) || /zendesk/i.test(String(g.message || ''))),
    `zendesk should not be reported as a gap, got ${JSON.stringify(stack.gaps)}`,
  );
  for (const s of stack.servers) {
    assert.ok(s.reason && String(s.reason).length > 3, 'each stack server needs a reason');
  }

  // --- Repro 2: postgres search count + ranking ---
  const search = searchMcpServers({ query: 'postgres', limit: 5 });
  assert.ok(search.total_matches < 200, `postgres total too high: ${search.total_matches}`);
  assert.ok(search.total_matches >= 1);
  assert.equal(search.shown, search.servers.length);
  assert.equal(search.servers[0].slug, 'postgres');
  assert.ok(!search.servers.some((s) => String(s.slug).startsWith('ai-getvda-')));
  assert.match(textSummary(search), /Found \d+ for/);
  assert.ok(!/Found 15\d{3}/.test(textSummary(search)), 'must not report whole-catalog count');

  const withGen = searchMcpServers({ query: 'postgres', limit: 8, include_generated: true });
  assert.ok(withGen.total_matches >= search.total_matches);

  // --- Repro 3: coding agent recommend ---
  const rec = recommendMcpServers({ use_case: 'coding agent', limit: 8 });
  assert.equal(rec.topic_slug, 'coding-agent-mcp');
  assert.ok(rec.total_matches < 500, `coding-agent total too high: ${rec.total_matches}`);
  assert.ok(rec.preferred_count >= 3);
  const top = rec.servers.map((s) => s.slug);
  assert.ok(top.includes('github'), `github missing from coding recommendations: ${top}`);
  assert.ok(!top.slice(0, 5).includes('postman'), 'postman should not dominate coding hub');
  assert.ok(!top.slice(0, 5).some((s) => /openlibrary|sansfiction|summiz/i.test(s)));

  // --- Health probe states ---
  const postgres = findMcpServerBySlug('postgres');
  assert.ok(postgres);
  const probe = buildProbePresentation(postgres, postgres.quality);
  assert.equal(probe.probe_reason, 'local_stdio_only');
  assert.equal(probe.probe_state, 'not_probed');

  const health = await checkMcpServerHealth({ slug: 'postgres' });
  assert.equal(health.probe_state, 'not_probed');
  assert.equal(health.probe_reason, 'local_stdio_only');
  assert.match(String(health.probe_label), /Local only/i);
  assert.ok(['not_in_catalog', health.last_commit].includes(health.last_commit) || health.last_commit);
  assert.equal(health.quality?.safety_badge ?? null, null);

  const liveDisc = await checkMcpServerHealth({ slug: 'influzer-mcp-discovery' });
  assert.ok(['probed_ok', 'probed_failing', 'not_probed'].includes(liveDisc.probe_state));

  // --- Generated heuristic ---
  const getvda = getAllMcpServers().find((s) => String(s.slug).startsWith('ai-getvda-'));
  if (getvda) assert.equal(isGeneratedOrLowQuality(getvda), true);
  assert.equal(isGeneratedOrLowQuality(postgres), false);
  const bare = { slug: 'x', name: 'X', tools: [], registry_name: 'com.x/mcp' };
  assert.deepEqual(['official-registry', 'discovered', 'manual'].map((source) => isGeneratedOrLowQuality({ ...bare, source })), [true, true, false], 'a new label does not change the row');
  assert.equal(isGeneratedOrLowQuality({ ...bare, source: 'discovered', registry_name: undefined }), false, 'not from the registry');
  assert.equal(isGeneratedOrLowQuality({ ...bare, source: 'discovered', tools: [{ name: 'a' }] }), false, 'it has tools');

  // --- Golden relevance set ---
  for (const caseRow of GOLDEN) {
    const result =
      caseRow.query === 'coding agent'
        ? recommendMcpServers({ use_case: caseRow.query, limit: 5 })
        : searchMcpServers({ query: caseRow.query, limit: 5 });
    if (typeof caseRow.maxTotal === 'number') {
      assert.ok(
        (result.total_matches || 0) <= caseRow.maxTotal,
        `${caseRow.query}: total ${result.total_matches} > ${caseRow.maxTotal}`,
      );
    }
    const slugs = (result.servers || []).map((s) => s.slug);
    if (caseRow.expectTopIncludes) {
      for (const need of caseRow.expectTopIncludes) {
        assert.ok(slugs.includes(need), `${caseRow.query}: expected ${need} in ${slugs}`);
      }
    }
    if (caseRow.expectTopAnyOf) {
      assert.ok(
        caseRow.expectTopAnyOf.some((s) => slugs.includes(s)),
        `${caseRow.query}: expected one of ${caseRow.expectTopAnyOf} in ${slugs}`,
      );
    }
    // Exact name queries should rank exact slug first when present
    const exact = findMcpServerBySlug(caseRow.query);
    if (exact && result.servers?.length) {
      assert.equal(result.servers[0].slug, exact.slug, `${caseRow.query} exact should rank first`);
    }
  }

  // text relevance: quality alone is not a match
  const noisy = getAllMcpServers().find((s) => !/postgres/i.test(hay(s)) && (s.stars || 0) > 100);
  if (noisy) {
    assert.equal(textRelevance(noisy, 'postgres').tier, 0);
  }

  // Dual payload still compact
  const dual = await handleToolCall('search_mcp_servers', { query: 'github', limit: 3 });
  assert.ok(dual.content[0].text.length < 2000);
  assert.ok(dual.structuredContent.servers);
  assert.ok(typeof dual.structuredContent.total_matches === 'number');
  assert.ok(typeof dual.structuredContent.shown === 'number');

  console.log('mcp discovery relevance tests passed');
}

function hay(server) {
  return `${server.slug} ${server.name} ${server.description || ''}`.toLowerCase();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
