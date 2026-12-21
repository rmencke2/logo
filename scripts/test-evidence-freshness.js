'use strict';

const assert = require('node:assert/strict');
const { loadCohort, loadStatusSystems, claimIndex, currentSystem } = require('../services/intelligence/aiCohort');
const { CASES, build, replayClock } = require('./phase-7h-cycle');

const clone = (value) => JSON.parse(JSON.stringify(value));
const cohort = loadCohort();
const systems = loadStatusSystems();
const now = replayClock(cohort);
const DAY = 86400000;
const OLD = '2025-01-01T00:00:00Z';
const packetText = (result) => [result.markdown, result.html, JSON.stringify(result.record), ...Object.values(result.toolkit.files)].join('\n');

function expire(test) {
  const data = { cohort: clone(cohort), systems: clone(systems) };
  const changed = [...data.cohort.claims, ...data.systems.claims].filter(test);
  assert.ok(changed.length, 'the test expired nothing');
  for (const claim of changed) claim.retrieved_at = OLD;
  return { ...data, changed };
}
const packets = (data, options = {}) => CASES.map((item) => build(item, { ...data, now, ...options }));
const baseline = packets({ cohort, systems });

// Replay gives the same packet on any later day, and says which date it was judged on.
const again = packets({ cohort, systems });
baseline.forEach((result, index) => {
  assert.equal(result.markdown, again[index].markdown);
  assert.equal(result.html, again[index].html);
  assert.equal(JSON.stringify(result.record), JSON.stringify(again[index].record));
  assert.equal(result.manifest.issuance, 'replay');
  assert.equal(result.manifest.evidence_as_of, cohort.retrieval.as_of);
  assert.ok(result.markdown.includes('Evidence date: 2026-12-21. This report is a replay'));
  assert.equal(result.manifest.expired_claims, 0);
});

// Expire one claim at a time. Its statement must disappear everywhere, and the packet must say that something was withheld.
for (const claim of [...cohort.claims, ...systems.claims]) {
  const data = expire((row) => row.id === claim.id);
  packets(data).forEach((result, index) => {
    const text = packetText(result);
    const id = CASES[index].profile.id;
    const shared = [...cohort.claims, ...systems.claims].some((row) => row.id !== claim.id && row.text.includes(claim.text));
    if (!shared) assert.ok(!result.markdown.includes(claim.text) && !Object.values(result.toolkit.files).some((body) => body.includes(claim.text)), `${id}: expired ${claim.id} is still stated`);
    assert.ok(!result.record.evidence_and_unresolved.sources.some((row) => row.excerpt === claim.excerpt && row.retrieved_at === OLD), `${id}: expired ${claim.id} is still cited`);
    assert.ok(result.record.evidence_basis.expired_claims.some((row) => row.id === claim.id));
    assert.ok(/withheld\./.test(result.record.evidence_basis.text), `${id}: the reader is told`);
    assert.ok(!/undefined|\[object Object\]|NaN/.test(text), `${id}: ${claim.id}`);
  });
}

const [north, red] = [0, 1];
const option = (result, id) => result.qualification.options.find((item) => item.id === id);

// Capability, plan, permission, and data claims: the option stops being usable and others stay as they were.
for (const dimension of ['capability', 'plan', 'data', 'permissions']) {
  const result = packets(expire((row) => row.subject_id.startsWith('google-gemini') && row.dimension === dimension))[red];
  assert.equal(option(result, 'google-gemini/business-starter').disposition, 'insufficient_evidence', dimension);
  assert.ok(!String(result.qualification.investigate_id).startsWith('google-gemini'), dimension);
  assert.equal(option(result, 'openai-chatgpt/business').disposition, 'candidate', 'unrelated evidence keeps its result');
}

// Administrative setup: the step is withdrawn, not only its citation.
const setup = packets(expire((row) => row.id === 'g-retention'))[north];
assert.ok(!setup.toolkit.files['ai-account-check.md'].includes('Under Gemini conversation history'));
assert.ok(/Withheld\. The evidence for this step is dated 2025-01-01/.test(setup.toolkit.files['ai-account-check.md']));
assert.ok(setup.toolkit.files['ai-account-check.md'].includes('turn off Workspace apps'), 'current steps stay');

// Prices and promotions.
const price = packets(expire((row) => row.dimension === 'price' && row.subject_id === 'anthropic-claude/team'))[red];
assert.equal(option(price, 'anthropic-claude/team').disposition, 'insufficient_evidence');
assert.equal(price.qualification.preferred_id, 'openai-chatgpt/business');
const microsoft = (result) => option(result, 'microsoft-copilot/copilot-business').cost;
assert.equal(microsoft(baseline[north]).monthly, 84);
assert.equal(microsoft(baseline[north]).promotion.monthly, 72);
assert.equal(microsoft(baseline[north]).account_quote, false);
assert.ok(/\$84 a month before tax, or \$1,008 for the year\. Promotional price \$18, or \$72 a month for 4 users, until 2026-12-31\. Eligibility is not confirmed/.test(baseline[north].toolkit.files['ai-options.md']));
assert.equal(microsoft(packets(expire((row) => row.id === 'ms-biz-renewal'))[north]).promotion, null, 'a promotion needs current terms');
const january = packets({ cohort, systems }, { now: Date.parse('2027-01-02T12:00:00Z') })[north];
assert.equal(microsoft(january).promotion, null, 'an ended promotion is not offered while the list price is current');
assert.equal(microsoft(january).monthly, 84);

// Residency.
const region = packets(expire((row) => row.id === 'g-region-gemini' || row.id === 'g-region-editions'))[north];
assert.ok(option(region, 'google-gemini/business-standard').dimensions.residency.open_requirements.includes('storage'));
assert.equal(region.qualification.preferred_id, null);

// Status lookup and customer wording.
const status = packets(expire((row) => row.id === 'ss-app-status'))[red];
assert.equal(status.record.conditional_branch.prompt, null, 'no approved wording, so no prompt');
assert.ok(!status.toolkit.files['saved-replies.md'] && !status.toolkit.files['ai-draft-prompt.md'] && !status.toolkit.files['ai-draft-test-cases.csv']);
assert.ok(/No reply wording is offered until it is retrieved again/.test(status.markdown), 'and the reader is told why');
assert.equal(status.decision.status, 'measure_first', 'the first step rests on the customer\'s own work, not on the expired page');
const one = packets(expire((row) => row.id === 'sh-scheduled'))[north];
assert.ok(!one.toolkit.files['ai-draft-prompt.md'].includes('Your order is scheduled'), 'an expired status leaves the prompt');
assert.ok(one.toolkit.files['ai-draft-prompt.md'].includes('Your order has not been fulfilled yet'), 'current wording stays');
assert.ok(one.record.conditional_branch.test_cases.some((row) => row.status === 'Scheduled' && row.mandatory_escalation), 'and a person handles it');
const provenance = currentSystem(systems.systems.find((row) => row.id === 'shipstation'), claimIndex(expire((row) => row.id === 'ss-app-link').systems, now));
assert.ok(provenance.provenance.every((row) => row.status === 'unresolved'));

// Discovery evidence: an expired page stops ranking a cause and stops suggesting a check. The customer's own numbers stay.
const lever = packets(expire((row) => row.id === 'ss-app-filter' || row.id === 'ss-app-refresh'))[red];
const cause = (result, id) => result.decision.causes.find((row) => row.id === id);
assert.equal(cause(baseline[red], 'exceptions').status, 'documented');
assert.equal(cause(lever, 'exceptions').status, 'no_evidence');
assert.ok(!lever.decision.experiment.today.some((row) => /filter/.test(row.text)));
assert.equal(lever.decision.experiment.title, baseline[red].decision.experiment.title);

// A record-state list with expired evidence still stops a reply, and says that it is out of date.
const states = packets(expire((row) => systems.systems.find((item) => item.id === 'shipstation').record_states.claims.includes(row.id)))[red];
assert.ok(/used only as a reason to stop/.test(states.markdown));
assert.ok(states.toolkit.files['saved-replies.md'].includes('label purchased'));

// Current issuance much later: nothing is qualified and nothing old is stated as current.
packets({ cohort, systems }, { now: now + 200 * DAY, issuance: 'current' }).forEach((result) => {
  assert.equal(result.qualification.preferred_id, null);
  assert.equal(result.qualification.investigate_id, null);
  assert.equal(result.manifest.issuance, 'current');
  assert.ok(result.manifest.expired_claims === cohort.claims.length + systems.claims.length);
  assert.ok(result.record.evidence_and_unresolved.sources.length === 0);
  assert.ok(!/\$\d+(\.\d+)? (per user|a month before tax)/.test(result.markdown + result.toolkit.files['ai-options.md']), 'no old price is shown');
  assert.ok(!Object.keys(result.toolkit.files).some((name) => /^(ship|status)-/.test(name)), 'older checklists are left out');
  assert.ok(result.decision.experiment.steps.length > 0, 'the sample can still go ahead');
});
console.log('evidence freshness tests ok');
