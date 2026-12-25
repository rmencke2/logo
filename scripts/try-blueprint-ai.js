#!/usr/bin/env node
'use strict';
// Writes AI drafts for three made-up businesses, exactly as a paid order would, so the owner can judge the quality before
// turning it on. Three paid model calls, no retries, no customer data, no database.
//   BUSINESS_BLUEPRINT_AI=<model id> ASSESSMENT_ALLOW_MODEL_SPEND=1 OPENAI_API_KEY=... node scripts/try-blueprint-ai.js <new folder>
// --auto writes them as automatic delivery does (BUSINESS_BLUEPRINT_AUTO): a second model call checks each one, and a draft
// that would not be sent is reported as failed. Six calls. It also shows how long each one took.
// --offline writes the engine drafts only, with no call.
const fs = require('fs');
const path = require('path');
const q = require('../services/businessBeta/blueprint/questionnaire');
const ai = require('../services/businessBeta/blueprint/aiDraft');
const { fromEngine, toText, problems } = require('../services/businessBeta/blueprint/document');
const { runAssessment } = require('../services/assessmentEngine/pipeline');
const { loadConfig } = require('../services/assessmentEngine/config');

const CASES = {
  'public-it-intake': { company_name: 'Fictional Civic Desk', business: 'IT services for public offices', customers: 'Other government agencies', industry: 'other', people: '100', region: 'EU', goals: 'One simple way to receive and approve work requests', technical: 'engineering', forbidden: ['auto_send'], w1_type: 'other', w1_description: 'Taking in work requests, with a price estimate and an overview of what is open', w1_example: 'On Tuesday three requests arrived on paper. One had no budget number, so two of us rang around for an hour and it was logged two days late.', w1_frequency: 'daily', w1_hours: '20', w1_hours_basis: 'total', w1_people: '4', w1_problems: 'Requests get lost and nobody can say how many are waiting', email: 'a@example.test' },
  'online-shop': { company_name: 'Fictional Harbor Lane Goods', business: 'Sells homewares online from one warehouse', customers: 'Households in the EU', industry: 'ecommerce', people: '12', region: 'EU', goals: 'Answer order questions faster without hiring', technical: 'ops', tools: ['shopify', 'gmail'], forbidden: ['auto_refund'], budget: '300', w1_type: 'order-status', w1_description: 'Answering where-is-my-order emails', w1_example: 'On Monday 40 emails asked about delayed parcels; two people copied tracking links from Shopify into replies for most of the morning.', w1_frequency: 'daily', w1_people: '3', w1_hours: '10', w1_hours_basis: 'total', w1_hourly_cost: '28', email: 'a@example.test' },
  'small-pottery': { company_name: 'Fictional Two Oaks Pottery', business: 'Makes and sells pottery from a studio', customers: 'Walk-in visitors and two local shops', industry: 'other', people: '2', region: 'UK', goals: 'Know when to reorder clay', technical: 'none', budget: '0', constraints: 'No new monthly subscriptions', w1_type: 'inventory-count', w1_description: 'Counting clay and glaze stock', w1_example: 'At the end of last month I counted the bags in the storeroom and wrote the totals in a notebook, about an hour.', w1_frequency: 'monthly', w1_hours: '0.25', w1_hours_basis: 'total', email: 'a@example.test' },
};

(async () => {
  const offline = process.argv.includes('--offline');
  const auto = process.argv.includes('--auto');
  const folder = process.argv.slice(2).find((item) => !item.startsWith('--'));
  if (!folder) { console.error('Give a new folder to write the drafts to.'); process.exit(2); }
  if (!offline && !ai.enabled(process.env)) { console.error(`No call was made. Set BUSINESS_BLUEPRINT_AI to ${ai.MODELS.join(' or ')}, ASSESSMENT_ALLOW_MODEL_SPEND=1 and OPENAI_API_KEY for this one command.`); process.exit(2); }
  if (fs.existsSync(folder)) { console.error('That folder exists already. Give a new one.'); process.exit(2); }
  fs.mkdirSync(folder, { recursive: true });
  let failed = 0;
  await Promise.all(Object.entries(CASES).map(async ([name, answers]) => {
    const read = q.readQuestionnaire(answers);
    if (!read.ok) throw new Error(`${name}: ${JSON.stringify(read.errors)}`);
    const base = fromEngine(runAssessment(q.engineInput(read.intake, 'BA-00000000'), { config: loadConfig({}) }), read.intake);
    try {
      let draft = base; let used = 'engine draft only, no call';
      if (!offline) { const from = Date.now(); const result = await ai.compose(base, read.intake, process.env, undefined, { auto }); draft = result.draft; used = `${Math.round((Date.now() - from) / 1000)} seconds, ${result.input_tokens} tokens in, ${result.output_tokens} out${auto ? `, ${result.corrected} lines corrected by the check` : ''}`; }
      fs.writeFileSync(path.join(folder, `${name}.md`), toText(draft, { reference: 'TEST', version: auto ? 'automatic' : 'draft, not reviewed', company: answers.company_name }));
      console.log(`${name}: ${used}. Left for you: ${problems(draft).length} of 9 sections.`);
    } catch (err) { failed += 1; console.error(`${name}: ${err.message}`); }
  }));
  console.log(`Written to ${path.resolve(folder)}`);
  if (failed) process.exit(1);
})();
