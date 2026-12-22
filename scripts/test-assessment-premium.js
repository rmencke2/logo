'use strict';

const assert = require('node:assert/strict');
const fs = require('fs');
const http = require('http');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');
const { createOpenAICompatible } = require('../services/assessmentEngine/providers/openaiCompatible');
const { priceUsage, completionCeilingUsd } = require('../services/assessmentEngine/pricing');
const { runPremiumAssessment } = require('../services/assessmentEngine/premium');
const { renderHtml } = require('../services/assessmentEngine/html');
const { checkRenderedParity } = require('../services/assessmentEngine/quality');
const { interpretEvaluation } = require('../services/assessmentEngine/schemas');
const { modelStatus, releaseDecision } = require('../services/assessmentEngine/harness');
const { harbor, northline, fieldnote, evaluationProfiles } = require('../services/assessmentEngine/fixtures');

function graph(id, company, statement, branched) {
  const supplier = id === 'supplier-bills';
  const nodes = [
    { id: 't', role: 'trigger', label: supplier ? `${company} receives a supplier bill` : `${company} starts ${statement || id}` },
    { id: 'a', role: 'action', label: supplier ? 'Read the supplier bill. Do not create a sales invoice.' : `A person reads the ${id} record` },
    { id: 'd', role: 'decision', label: supplier ? 'Is this a supplier bill, a sales invoice, or a paid expense?' : `Does ${company} accept this ${id} item?` },
    { id: 'p', role: 'approval', label: `A person at ${company} approves before any write` },
    { id: 'o', role: 'outcome', label: supplier ? 'The supplier bill is posted by a person' : `${company} records the ${id} outcome` },
    { id: 'e', role: 'exception', label: supplier ? 'A paid expense is filed and not posted as a bill' : `Hold the ${id} item for a person at ${company}` },
  ];
  const edges = [
    { from: 't', to: 'a', when: 'received' },
    { from: 'a', to: 'd', when: 'read' },
    { from: 'd', to: 'p', when: 'yes' },
  ];
  if (branched) edges.push({ from: 'p', to: 'o', when: 'approved' }, { from: 'd', to: 'e', when: 'no' });
  return { id, nodes, edges };
}

function answer(body) {
  const system = body.messages[0].content;
  const packet = JSON.parse(body.messages[1].content);
  const stage = (system.match(/id:\s*([a-z-]+)/) || [])[1];
  const company = packet.profile?.company_name || packet.company || 'The company';
  const ids = packet.priority_ids || (packet.profile?.workflows || []).map((item) => item.id);
  const statement = packet.profile?.workflows?.[0]?.statement || '';
  const systemName = packet.profile?.stack?.[0]?.name || 'the existing system';
  if (stage === 'workflow-architecture') {
    return { workflows: ids.map((id) => graph(id, company, statement, false)) };
  }
  if (stage === 'repair') {
    return {
      workflows: ids.map((id) => graph(id, company, statement, true)),
      plans: ids.map((id) => ({
        opportunity_id: id,
        role: 'Operations lead',
        horizon_days: 30,
        steps: [1, 2, 3, 4, 5, 6].map((number) => `Step ${number}: a person at ${company} uses ${systemName} for ${id} and records the result.`),
      })),
    };
  }
  if (stage === 'implementation-roadmap') {
    return {
      plans: ids.map((id) => ({
        opportunity_id: id,
        role: 'Operations lead',
        horizon_days: 30,
        steps: [1, 2, 3, 4, 5, 6].map((number) => `Step ${number}: a person at ${company} uses ${systemName} for ${id} and records the result.`),
      })),
    };
  }
  if (stage === 'report-author') {
    return {
      executive: `${company} stated this work: ${statement || 'the named workflow'}. The weekly labor figure is the supplied finance value. It is capacity, not guaranteed payroll savings.`,
      workflow: `${company} keeps a person on the approval before any write to ${systemName}.`,
      playbook: `Measure one normal week at ${company} before connecting a new tool.`,
      security: `Forbidden actions stay off. A person at ${company} approves every write.`,
    };
  }
  if (stage === 'independent-evaluator') {
    return {
      total: 92,
      dimensions: { business: 15, commercial: 15, financial: 15, workflow: 15, technology: 10, roadmap: 10, evidence: 10, presentation: 5, risk: 5 },
      critical: [],
      deficiencies: [],
      publishable_recommendation: true,
    };
  }
  if (stage === 'research-synthesis') {
    return { notes: ['Use only supplied sources.'], rejected: ['https://evil.example/price'] };
  }
  return { facts: [company], assumptions: [], gaps: packet.profile?.gaps || [], confidence: 'medium', opportunities: [] };
}

function listen(handler) {
  const server = http.createServer(handler);
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

async function main() {
  const liveEnv = { ...process.env };
  for (const name of ['ASSESSMENT_MODEL_API_KEY', 'OPENAI_API_KEY', 'XAI_API_KEY', 'ASSESSMENT_ALLOW_MODEL_SPEND', 'ASSESSMENT_MODEL_PROVIDER', 'ASSESSMENT_MODEL_REASONING', 'ASSESSMENT_MODEL_EVALUATION']) {
    delete liveEnv[name];
  }
  const blockedLive = spawnSync(process.execPath, [path.join(__dirname, 'run-live-assessment.js')], { env: liveEnv, encoding: 'utf8' });
  assert.equal(blockedLive.status, 2);
  assert.match(blockedLive.stderr, /ASSESSMENT_MODEL_API_KEY/);
  assert.equal(blockedLive.stderr.includes('sk-'), false);
  const astra = priceUsage({
    prompt_tokens: 1000,
    completion_tokens: 500,
    prompt_tokens_details: { cached_tokens: 200, cache_write_tokens: 100 },
    completion_tokens_details: { reasoning_tokens: 300 },
  }, 'gpt-6.3-astra');
  assert.equal(astra.usd, 0.0267);
  assert.equal(astra.reasoning_tokens, 300);
  assert.equal(astra.status, 'configured_rate');
  assert.notEqual(astra.usd, 0.0387);
  const sol = priceUsage({
    prompt_tokens: 1000,
    completion_tokens: 500,
    prompt_tokens_details: { cached_tokens: 200, cache_write_tokens: 100 },
    completion_tokens_details: { reasoning_tokens: 300 },
  }, 'gpt-6.2-sol');
  assert.equal(sol.usd, 0.0067);
  assert.equal(sol.rate_id, 'gpt-6.2-sol');
  const longAstra = priceUsage({ prompt_tokens: 272001, completion_tokens: 1 }, 'gpt-6.3-astra');
  assert.equal(longAstra.long_context, true);
  assert.equal(longAstra.usd, 4.3521);
  assert.equal(completionCeilingUsd('gpt-6.3-astra', 25000), 1);
  assert.equal(completionCeilingUsd('gpt-6.2-sol', 12000), 0.12);

  let rateHits = 0;
  let meteredHits = 0;
  const seenBodies = [];
  const server = await listen((req, res) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => {
      let body;
      try {
        body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      } catch (error) {
        res.writeHead(400, { connection: 'close' });
        res.end(JSON.stringify({ error: error.message }));
        return;
      }
      try {
      seenBodies.push(body);
      if (body.messages?.[1]?.content?.includes('"probe":"metered"')) {
        meteredHits += 1;
        if (meteredHits === 1) {
          res.writeHead(500, { 'content-type': 'application/json', connection: 'close' });
          res.end(JSON.stringify({
            id: 'req-meter-1',
            usage: { prompt_tokens: 10, completion_tokens: 10 },
            error: 'unavailable',
          }));
          return;
        }
        res.writeHead(200, { 'content-type': 'application/json', connection: 'close' });
        res.end(JSON.stringify({
          id: 'req-meter-2',
          model: 'gpt-6.2-sol',
          choices: [{ message: { content: '{"ok":true}' } }],
          usage: {
            prompt_tokens: 10,
            completion_tokens: 10,
            prompt_tokens_details: { cached_tokens: 0, cache_write_tokens: 0 },
            completion_tokens_details: { reasoning_tokens: 4 },
          },
        }));
        return;
      }
      if (body.messages?.[1]?.content?.includes('"probe":"rate"')) {
        rateHits += 1;
        if (rateHits === 1) {
          res.writeHead(429, { 'content-type': 'application/json', connection: 'close' });
          res.end(JSON.stringify({ error: 'slow down' }));
          return;
        }
        res.writeHead(200, { 'content-type': 'application/json', connection: 'close' });
        res.end(JSON.stringify({
          id: 'req-rate',
          model: 'mock-model-v1',
          choices: [{ message: { content: '{"ok":true}' } }],
          usage: { prompt_tokens: 1000, completion_tokens: 500 },
        }));
        return;
      }
      if (body.messages?.[1]?.content?.includes('"probe":"bad"')) {
        res.writeHead(200, { 'content-type': 'application/json', connection: 'close' });
        res.end(JSON.stringify({
          id: 'req-bad',
          model: 'mock-model-v1',
          choices: [{ message: { content: 'not-json' } }],
        }));
        return;
      }
      const json = answer(body);
      res.writeHead(200, { 'content-type': 'application/json', connection: 'close' });
      res.end(JSON.stringify({
        id: `req-${json.workflows ? 'workflow' : 'stage'}`,
        model: 'mock-model-v1',
        choices: [{ message: { content: JSON.stringify(json) } }],
        usage: { prompt_tokens: 100, completion_tokens: 80 },
      }));
      } catch (error) {
        res.writeHead(500, { 'content-type': 'application/json', connection: 'close' });
        res.end(JSON.stringify({ error: error.message }));
      }
    });
  });
  const { port } = server.address();
  const provider = createOpenAICompatible({
    apiKey: 'test-key',
    baseUrl: `http://127.0.0.1:${port}/v1`,
    model: 'mock-model-v1',
    retryDelayMs: 0,
    rates: { inputPerMillion: 2, outputPerMillion: 8 },
  });

  const rated = await provider.complete({ system: 'id: business-analysis', input: { probe: 'rate' } });
  assert.equal(rated.used, true);
  assert.equal(rated.request_id, 'req-rate');
  assert.equal(rated.model, 'mock-model-v1');
  assert.equal(rated.attempts, 2);
  assert.equal(rated.input_tokens, 1000);
  assert.equal(rated.output_tokens, 500);
  assert.equal(rated.cost_usd, 0.006);
  assert.equal(rated.cost_status, 'configured_rate');
  assert.equal(seenBodies[0].max_tokens, undefined);
  assert.equal(seenBodies[0].temperature, undefined);
  assert.equal(seenBodies[0].max_completion_tokens, 2000);
  assert.equal(seenBodies[0].response_format.type, 'json_object');

  const cardProvider = createOpenAICompatible({
    apiKey: 'test-key',
    baseUrl: `http://127.0.0.1:${port}/v1`,
    model: 'gpt-6.2-sol',
    retryDelayMs: 0,
  });
  const metered = await cardProvider.complete({ system: 'id: business-analysis', input: { probe: 'metered' }, model: 'gpt-6.2-sol' });
  assert.equal(metered.attempts, 2);
  assert.equal(metered.input_tokens, 20);
  assert.equal(metered.output_tokens, 20);
  assert.equal(metered.reasoning_tokens, 4);
  assert.equal(metered.cost_usd, 0.0002);
  assert.equal(metered.rate_id, 'gpt-6.2-sol');
  assert.equal(metered.request_ids[0], 'req-meter-1');

  await assert.rejects(provider.complete({ system: 'id: business-analysis', input: { probe: 'bad' } }), (error) => error.code === 'bad_response');

  const capped = await runPremiumAssessment(harbor, {
    provider,
    maxCostUsd: 0,
    config: {
      models: {
        reasoning: { model: 'gpt-6.3-astra', max_tokens: 2000 },
        evaluation: { model: 'gpt-6.2-sol', max_tokens: 2000 },
      },
    },
  });
  assert.equal(capped.publishable, false);
  assert.equal(capped.manifest.blocked, 'cost_ceiling');
  assert.equal(capped.manifest.stages.length, 0);
  assert.equal(capped.manifest.outcome, 'rejected');

  const blocked = await runPremiumAssessment(harbor);
  assert.equal(blocked.publishable, false);
  assert.equal(blocked.live_validation, false);
  assert.equal(blocked.manifest.blocked, 'model_not_configured');

  const low = interpretEvaluation({ total: 90, dimensions: { business: 15, commercial: 15, financial: 15, workflow: 4, technology: 10, roadmap: 10, evidence: 10, presentation: 5, risk: 5 }, critical: [] });
  assert.equal(low.ok, false);
  const critical = interpretEvaluation({ total: 95, dimensions: { business: 15, commercial: 15, financial: 15, workflow: 15, technology: 10, roadmap: 10, evidence: 10, presentation: 5, risk: 5 }, critical: ['fabricated source'] });
  assert.equal(critical.ok, false);

  const legal = evaluationProfiles().find((item) => item.id === 'legal');
  const runs = [];
  for (const input of [harbor, northline, fieldnote, legal]) {
    const result = await runPremiumAssessment(input, { provider, maxRepairs: 2 });
    assert.equal(result.live_validation, false, input.id);
    assert.equal(result.publishable, true, `${input.id} ${JSON.stringify(result.manifest.quality_failures || result.manifest.blocked || result.error)}`);
    assert.equal(result.report.methodology.model_called, true);
    assert.equal(result.report.methodology.degraded_fallback, false);
    assert.ok(result.manifest.repairs >= 1);
    assert.ok(result.manifest.dropped.some((item) => item.includes('evil.example')));
    assert.equal(result.report.markdown.includes('evil.example'), false);
    assert.equal(JSON.stringify(result.report.research).includes('evil.example'), false);
    assert.equal(result.report.research.some((bundle) => bundle.vendors.some((vendor) => vendor.price != null)), false);
    const html = renderHtml(result.report);
    assert.equal(html.includes('a person, existing system'), false);
    assert.equal(html.includes('Not a live model assessment'), true);
    assert.equal(html.includes('<script>alert'), false);
    const parity = checkRenderedParity(result.report, html);
    assert.equal(parity.ok, true, JSON.stringify(parity.failures));
    for (const item of result.report.opportunities || []) {
      if (item.kind !== 'discovered' && item.kind !== 'strategic') continue;
      const rendered = html.replace(/<[^>]+>/g, ' ');
      let from = 0;
      while (from < rendered.length) {
        const index = rendered.indexOf(item.title, from);
        if (index === -1) break;
        const window = rendered.slice(Math.max(0, index - 280), index + item.title.length + 280);
        assert.match(window, /hypothesis, not a confirmed customer fact|did not confirm/i);
        from = index + item.title.length;
      }
    }
    const weekly = result.report.finance.find((item) => item.pools[0]?.weekly_usd != null);
    if (input.id === 'harbor-ledger') {
      assert.equal(weekly.pools[0].weekly_usd, 270);
      const quickbooks = result.report.research.flatMap((bundle) => bundle.vendors).find((vendor) => vendor.slug === 'quickbooks');
      assert.equal(quickbooks.business_catalog.official, 'Official OSS');
      assert.match(result.report.markdown, /business catalog/);
      const bills = (result.report.recommendations || []).find((item) => item.opportunity_id === 'supplier-bills');
      assert.ok(bills, 'Harbor premium generation stores a supplier-bill recommendation');
      assert.notEqual(bills.path, 'configure_existing');
      assert.ok((bills.mandatory_gaps || []).includes('extract_document_data'));
      assert.doesNotMatch(bills.next_action || '', /Next action: configure the current software/);
      assert.doesNotMatch(result.report.markdown, /supplier-bills:[^\n]*configure the current software/);
      assert.match(result.report.markdown, /Hypothesis, not a confirmed customer fact/);
      assert.doesNotMatch(result.report.markdown, /Hypothesis, not a confirmed customer fact: Hypothesis, not a confirmed customer fact:/);
      const premiumSource = fs.readFileSync(path.join(__dirname, '..', 'services', 'assessmentEngine', 'premium.js'), 'utf8');
      const advisoryAt = premiumSource.indexOf('applyAdvisory(records, report.advisory_review)');
      assert.ok(advisoryAt >= 0, 'Premium generation still applies advisory review');
      assert.match(premiumSource.slice(advisoryAt, advisoryAt + 700), /applyMatchConstraints\(/);
    }
    runs.push({
      id: input.id,
      company: result.report.company_name,
      words: result.report.markdown.split(/\s+/).filter(Boolean).length,
      repairs: result.manifest.repairs,
      tokens: result.manifest.tokens,
      cost_usd: result.manifest.cost_usd,
      prompts: result.manifest.prompts.map((item) => `${item.id}@${item.version}`),
      model: result.manifest.stages[0].model,
      publishable: result.publishable,
      live_validation: result.live_validation,
    });
    if (input.id === 'harbor-ledger') {
      const dir = path.join(__dirname, '..', 'docs', 'assessments', 'internal-qa');
      fs.mkdirSync(dir, { recursive: true });
      const htmlPath = path.join(dir, 'harbor-mock.html');
      fs.writeFileSync(htmlPath, html);
      fs.writeFileSync(path.join(dir, 'harbor-mock-manifest.json'), JSON.stringify(result.manifest, null, 2));
      const chrome = spawnSync('google-chrome', ['--version']);
      if (chrome.error) {
        console.log('PDF parity SKIPPED: google-chrome is not installed');
      } else {
        const pdfPath = path.join(dir, 'harbor-mock.pdf');
        const printed = spawnSync('google-chrome', [
          '--headless=new', '--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage', '--no-first-run',
          '--user-data-dir=/tmp/influzer-premium-pdf', '--no-pdf-header-footer', '--timeout=20000',
          `--print-to-pdf=${pdfPath}`,
          `file://${htmlPath}`,
        ], { timeout: 20000 });
        if ((!fs.existsSync(pdfPath) || fs.statSync(pdfPath).size < 10000) && printed.status !== 0) {
          throw new Error('PDF renderer did not write the internal QA file');
        }
        const pdfText = execFileSync('pdftotext', [pdfPath, '-'], { encoding: 'utf8' });
        assert.ok(pdfText.includes('Harbor Ledger'));
        assert.ok(pdfText.includes('Not a live model assessment'));
        assert.ok(pdfText.includes('$270') || pdfText.includes('270'));
        assert.equal(pdfText.includes('a person, existing system'), false);
      }
    }
  }

  const release = releaseDecision({ traces: [], model: modelStatus(), rubric: null });
  assert.equal(release.approved, false);
  console.log(JSON.stringify(runs, null, 2));
  console.log('assessment-premium mock path ok; live validation was not run');
  server.close();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
