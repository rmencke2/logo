'use strict';

const assert = require('node:assert/strict');
const { normalizeArchitectures, verifyArchitectures, stripUnverifiedPrices } = require('../services/playbook/solutionArchitect');

const raw = {
  architectures: [
    {
      id: 'staff-draft',
      strategy_family: 'general_purpose_assisted',
      business_outcome: 'A reviewed status reply is sent by a person.',
      ai_responsibility: 'The assistant drafts an unsent reply from the approved fields only.',
      component_capabilities: [
        { component: 'Lookup', capability: 'Copy the approved status fields', supplier: 'Support person' },
        { component: 'Draft', capability: 'Draft the reply', supplier: 'General-purpose assistant' },
      ],
      inputs: ['Approved status fields'],
      outputs: ['Unsent draft'],
      integration: 'None for the first pilot.',
      human_approval: 'A person reviews and sends.',
      security_boundary: 'Paste only approved fields.',
      complexity: 'low',
      commercial: 'No new software price. A $20 assistant subscription is not in the evidence.',
      claims_requiring_research: ['Which assistant account the company will use.'],
      prompt: 'Draft a short status reply from the fields below.',
      synthetic_example: { input: 'Order NL-1001 is fulfilled.', output: 'Your order NL-1001 has been fulfilled.' },
      pilot_steps: ['Copy the fields', 'Paste the prompt', 'Review and send'],
      measurement: 'Count minutes and edits.',
      preferred_for_first_pilot: true,
    },
    {
      id: 'native',
      strategy_family: 'native_saas_ai',
      business_outcome: 'A native assistant drafts the reply.',
      ai_responsibility: 'Shopify Sidekick drafts from the order.',
      component_capabilities: [{ component: 'Sidekick', capability: 'Draft from the live order', supplier: 'Shopify Sidekick' }],
      inputs: ['Order'],
      outputs: ['Draft'],
      integration: 'Unknown.',
      human_approval: 'A person sends.',
      security_boundary: 'Unknown data handling.',
      complexity: 'moderate',
      commercial: 'Price was not retrieved.',
      claims_requiring_research: ['Sidekick help page.'],
      prompt: 'Use Sidekick to draft. Do not send.',
      synthetic_example: { input: 'Order NL-1002', output: 'Draft.' },
      pilot_steps: ['Open Sidekick'],
      measurement: 'Count whether the draft used only the open order.',
      preferred_for_first_pilot: false,
    },
    {
      id: 'api',
      strategy_family: 'api_or_low_code',
      business_outcome: 'An integration retrieves the shipment and drafts a reply.',
      ai_responsibility: 'The assistant drafts after an API lookup.',
      component_capabilities: [{ component: 'API', capability: 'Read customer tracking status in transit', supplier: 'ShipStation API' }],
      inputs: ['API response'],
      outputs: ['Draft'],
      integration: 'Developer API.',
      human_approval: 'A person sends.',
      security_boundary: 'API keys stay with an engineer.',
      complexity: 'high',
      commercial: 'Use the published Starter amount only if it is in evidence.',
      claims_requiring_research: ['Whether the API returns customer tracking progress.'],
      prompt: 'Draft from the API status. Do not send. Do not invent a status.',
      synthetic_example: { input: 'status in transit', output: 'Your shipment is in transit.' },
      pilot_steps: ['Do not run this until the field is documented.'],
      measurement: 'Stop if the status is not on the page.',
      preferred_for_first_pilot: false,
    },
  ],
};

const normalized = normalizeArchitectures(raw, 'shipment-status');
assert.equal(normalized.errors.length, 0);
const verified = verifyArchitectures(normalized, {
  pages: [{ url: 'https://docs.shipstation.com/openapi/shipments/list_shipments', text: 'shipment_status enum pending processing label_purchased cancelled' }],
}, 'shipment-status');
assert.equal(verified.preferred_id, 'staff-draft');
const api = verified.architectures.find((item) => item.id === 'api');
assert.equal(api.verification[0].status, 'confirmed_incompatible');
assert.equal(api.usable, false);
const staff = verified.architectures.find((item) => item.id === 'staff-draft');
assert.equal(staff.usable, true);
assert.match(staff.prompt, /Do not send/);
assert.match(staff.commercial, /unpublished price/);
assert.equal(staff.verification.find((item) => item.supplier === 'General-purpose assistant').status, 'conditional');
const objectExample = normalizeArchitectures({
  architectures: raw.architectures.map((item, index) => index === 0 ? {
    ...item,
    synthetic_example: { input: { status: 'label created', reference: 'FAKE-1' }, output: 'A label was created.' },
  } : item),
}, 'order-status');
assert.match(objectExample.architectures[0].synthetic_example.input, /label created/);
assert.equal(stripUnverifiedPrices('Starter $14.99', 'Starter $14.99'), 'Starter $14.99');

const broken = normalizeArchitectures({ architectures: [raw.architectures[0]] }, 'order-status');
assert.ok(broken.errors.length);

console.log('solution architect tests ok');
