'use strict';

// The Blueprint questionnaire: what the customer is asked, how it is checked, and how it maps to the assessment engine.
//
// Every field supports a decision in the engine (services/assessmentEngine/profile.js) or the founder's review:
//   business, customers, industry, people, region     -> profile (industry selects researched patterns; people sizes the plan)
//   goals, constraints, forbidden                      -> profile goals and guardrails (forbidden automations are never proposed)
//   technical                                          -> which implementation paths are feasible (an agent install needs an engineer)
//   workflows[].type                                   -> the engine's researched task pattern (closed list; "other" goes to the founder)
//   workflows[].description, example                   -> facts the plan rests on, shown to the founder
//   workflows[].people, hours, hours_basis, rate       -> deterministic labor math (total team hours vs per person kept apart)
//   workflows[].frequency, handoffs, problems, system  -> bottleneck evidence for the founder; the system feeds the stack match
//   tools, software_spend, budget                      -> existing stack analysis and the budget limit on any new tool
//   tried, data, skills                                -> readiness and implementation constraints
//   email, followup                                    -> delivery only
const TAXONOMY = require('../../assessmentEngine/data/taxonomy.json');
const { OFFER } = require('./offer');

const INDUSTRIES = Object.freeze([
  ['accounting', 'Accounting or bookkeeping'], ['professional-services', 'Professional services or consulting'], ['legal', 'Legal'],
  ['agency', 'Marketing, design or creative agency'], ['ecommerce', 'Online store or e-commerce'], ['saas', 'Software or SaaS'],
  ['education', 'Education or training'], ['clinic', 'Clinic or health practice (admin only)'], ['logistics', 'Logistics or delivery'],
  ['manufacturing', 'Manufacturing or production'], ['nonprofit', 'Nonprofit'], ['other', 'Something else'],
]);
const REGIONS = Object.freeze([['US', 'United States'], ['EU', 'European Union'], ['UK', 'United Kingdom'], ['OTHER', 'Elsewhere']]);
const TECHNICAL = Object.freeze([['none', 'Nobody technical: we use apps as they come'], ['ops', 'Someone comfortable setting up apps and automations'], ['engineering', 'A developer or engineer']]);
const FREQUENCIES = Object.freeze([['daily', 'Every day'], ['weekly', 'Every week'], ['monthly', 'Every month'], ['irregular', 'Irregularly']]);
const HOURS_BASIS = Object.freeze([['total', 'Hours for the whole team together'], ['per_person', 'Hours for each person']]);
const DATA = Object.freeze([['organized', 'In one or two systems, fairly tidy'], ['scattered', 'Spread across email, files and apps'], ['paper', 'Mostly on paper or in people\'s heads'], ['unknown', 'Not sure']]);
const FORBIDDEN = Object.freeze([['auto_send', 'Software must never send messages to customers on its own'], ['auto_refund', 'Software must never issue refunds or change orders'], ['auto_post_ledger', 'Software must never post to the accounts on its own']]);
// The engine's researched task patterns, plus "other", which the engine cannot analyze and the founder handles.
// The engine's own titles are advice in its internal wording, so customers (and the AI) get these plain names.
const TASK_NAMES = Object.freeze({
  'supplier-bills': 'Entering supplier bills', 'document-filing': 'Filing documents', 'client-email-draft': 'Writing emails to clients',
  'order-status': 'Answering order-status questions', 'marketing-mail': 'Sending marketing emails', 'support-drafts': 'Answering customer support questions',
  'sales-notes': 'Writing sales notes in a CRM', 'billing-lookup': 'Looking up plans and billing', 'knowledge-search': 'Finding internal information',
  'code-read': 'Looking things up in code', 'appointment-faq': 'Answering appointment questions', 'contract-review': 'Checking contracts',
  'shipment-status': 'Checking shipment status', 'campaign-copy': 'Writing campaign copy', 'inventory-count': 'Counting stock',
  'student-faq': 'Answering student questions', 'donor-receipts': 'Preparing donor receipts',
});
const WORKFLOW_TYPES = Object.freeze([...TAXONOMY.opportunities.map((item) => [item.id, TASK_NAMES[item.id] || item.title, item.function]), ['other', 'Something else (we will read your description)', 'other']]);
// Tools the engine has stored evidence for. Anything else is typed in and kept by name.
const KNOWN_TOOLS = Object.freeze([
  ['quickbooks', 'QuickBooks'], ['xero', 'Xero'], ['gmail', 'Gmail or Google Workspace'], ['google-drive', 'Google Drive'], ['shopify', 'Shopify'],
  ['klaviyo', 'Klaviyo'], ['mailchimp', 'Mailchimp'], ['hubspot', 'HubSpot'], ['salesforce', 'Salesforce'], ['zendesk', 'Zendesk'],
  ['freshdesk', 'Freshdesk'], ['intercom', 'Intercom'], ['notion', 'Notion'], ['stripe', 'Stripe'], ['github', 'GitHub'],
]);
const MAX_WORKFLOWS = 3;

const CONTACT = /(\+?\d[\d\s().-]{7,}\d)|([^\s@]+@[^\s@]+\.[^\s@]+)|(https?:\/\/|www\.)/i;
// Requests that cannot responsibly be sold as a business-process plan. Checked before any payment.
const OUT_OF_SCOPE = [
  [/\b(diagnos\w*|prescri\w*|medication|dosage|treatment plan|symptom\w*)\b/i, 'medical advice'],
  [/\b(lawsuit|sue\b|suing|legal advice|custody|immigration case)\b/i, 'legal advice'],
  [/\b(invest(ment)? advice|which stocks?|crypto (trading|signals))\b/i, 'investment advice'],
  [/\b(surveil\w*|track (my )?(employees?|staff) (location|keystrokes)|spy on)\b/i, 'monitoring people'],
];

const clean = (value, most) => String(value == null ? '' : value).replace(/\r\n/g, '\n').replace(/[ \t]+/g, ' ').trim().slice(0, most);
const keys = (list) => list.map(([value]) => value);
function number(value, { min, max, integer = false } = {}) {
  const text = String(value == null ? '' : value).trim().replace(/[$,\s]/g, '');
  if (!text) return { value: null };
  const parsed = Number(text);
  if (!Number.isFinite(parsed) || parsed < min || parsed > max || (integer && !Number.isInteger(parsed))) return { error: true };
  return { value: Math.round(parsed * 100) / 100 };
}

// Reads the posted form into one versioned intake. Returns { ok, intake, email, followup, errors, values }.
function readQuestionnaire(body = {}) {
  const errors = {};
  const values = { ...body };
  const need = (name, text, most, label) => { const value = clean(text, most); if (!value) errors[name] = `Please tell us ${label}.`; return value; };
  const freeText = (name, value) => { if (value && CONTACT.test(value)) errors[name] = 'Please leave out email addresses, phone numbers and links.'; return value; };
  const pick = (name, value, list, { required = false, label } = {}) => {
    const v = clean(value, 40);
    if (!v) { if (required) errors[name] = `Please choose ${label}.`; return null; }
    if (!keys(list).includes(v)) { errors[name] = 'Please choose one of the options.'; return null; }
    return v;
  };

  const intake = {
    schema: OFFER.intake_schema,
    version: OFFER.intake_version,
    offer: OFFER.id,
    company_name: freeText('company_name', clean(body.company_name, 120)),
    business: freeText('business', need('business', body.business, 400, 'what your business sells')),
    customers: freeText('customers', need('customers', body.customers, 300, 'who your customers are')),
    industry: pick('industry', body.industry, INDUSTRIES, { required: true, label: 'the closest industry' }),
    people: null,
    region: pick('region', body.region, REGIONS, { required: true, label: 'where the business operates' }),
    goals: freeText('goals', need('goals', body.goals, 600, 'what you want to improve in the next few months')),
    constraints: freeText('constraints', clean(body.constraints, 600)),
    forbidden: [].concat(body.forbidden || []).map((item) => clean(item, 40)).filter((item) => keys(FORBIDDEN).includes(item)),
    technical: pick('technical', body.technical, TECHNICAL, { required: true, label: 'who could set things up' }),
    tools: [].concat(body.tools || []).map((item) => clean(item, 40)).filter((item) => keys(KNOWN_TOOLS).includes(item)),
    other_tools: freeText('other_tools', clean(body.other_tools, 300)),
    software_spend_monthly_usd: null,
    budget_monthly_usd: null,
    tried: freeText('tried', clean(body.tried, 600)),
    data: pick('data', body.data, DATA, { label: 'where the information lives' }),
    workflows: [],
  };
  const people = number(body.people, { min: 1, max: 100000, integer: true });
  if (people.error) errors.people = 'Please give the number of people as a whole number.';
  else if (people.value == null) errors.people = 'Please tell us roughly how many people work in the business.';
  intake.people = people.value ?? null;
  for (const [name, field] of [['software_spend', 'software_spend_monthly_usd'], ['budget', 'budget_monthly_usd']]) {
    const amount = number(body[name], { min: 0, max: 1000000 });
    if (amount.error) errors[name] = 'Please give a monthly amount in US dollars, or leave it empty if you are not sure.';
    else intake[field] = amount.value;
  }

  for (let i = 1; i <= MAX_WORKFLOWS; i += 1) {
    const f = (name) => body[`w${i}_${name}`];
    const description = clean(f('description'), 600);
    const anything = description || clean(f('example'), 800) || clean(f('hours'), 10) || clean(f('type'), 40);
    if (i > 1 && !anything) continue;
    const key = (name) => `w${i}_${name}`;
    const workflow = {
      type: pick(key('type'), f('type'), WORKFLOW_TYPES, { required: true, label: 'the closest kind of work' }),
      description: freeText(key('description'), description),
      example: freeText(key('example'), clean(f('example'), 800)),
      frequency: pick(key('frequency'), f('frequency'), FREQUENCIES, { required: true, label: 'how often it happens' }),
      people: null, hours: null,
      hours_basis: pick(key('hours_basis'), f('hours_basis'), HOURS_BASIS, { label: 'whether the hours are for the team or each person' }),
      hourly_cost_usd: null,
      handoffs: freeText(key('handoffs'), clean(f('handoffs'), 400)),
      problems: freeText(key('problems'), clean(f('problems'), 400)),
      system: freeText(key('system'), clean(f('system'), 200)),
    };
    if (!description) errors[key('description')] = 'Please describe the work in a sentence or two.';
    if (i === 1 && !workflow.example) errors[key('example')] = 'Please describe the last time it happened.';
    const wp = number(f('people'), { min: 1, max: 100000, integer: true });
    if (wp.error) errors[key('people')] = 'Please give a whole number of people.'; else workflow.people = wp.value;
    const hours = number(f('hours'), { min: 0.25, max: 100000 });
    if (hours.error) errors[key('hours')] = 'Please give the hours a week as a number, or leave it empty if you are not sure.'; else workflow.hours = hours.value;
    const rate = number(f('hourly_cost'), { min: 1, max: 2000 });
    if (rate.error) errors[key('hourly_cost')] = 'Please give an hourly cost in US dollars between 1 and 2,000, or leave it empty.'; else workflow.hourly_cost_usd = rate.value;
    if (workflow.hours != null && !workflow.hours_basis) errors[key('hours_basis')] = 'Please say whether the hours are for the whole team or for each person.';
    intake.workflows.push(workflow);
  }

  const ok = Object.keys(errors).length === 0;
  if (ok) for (const conflict of conflicts(intake)) errors[conflict.field] = conflict.message;
  const email = clean(body.email, 200).toLowerCase();
  if (!/^[^\s@<>()",;:]{1,64}@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/.test(email)) errors.email = 'Please give an email address for the Blueprint.';
  return { ok: Object.keys(errors).length === 0, intake, email, followup: body.followup === 'yes', errors, values };
}

// Figures that cannot all be true. We ask instead of guessing.
function conflicts(intake) {
  const found = [];
  intake.workflows.forEach((workflow, index) => {
    const key = (name) => `w${index + 1}_${name}`;
    if (workflow.people != null && intake.people != null && workflow.people > intake.people) found.push({ field: key('people'), message: `You said ${workflow.people} people do this, but ${intake.people} work in the business. Please check either number.` });
    const total = teamHours(workflow);
    const heads = workflow.people || (workflow.hours_basis === 'per_person' ? null : intake.people);
    if (total != null && heads && total / heads > 60) found.push({ field: key('hours'), message: `That is more than 60 hours a week for each person doing it. Did you mean hours for the whole team, or a month rather than a week?` });
    if (workflow.hours_basis === 'per_person' && workflow.hours != null && !workflow.people) found.push({ field: key('people'), message: 'You gave hours for each person. Please say how many people do this, so we can work out the team total.' });
  });
  return found;
}

// Total team hours a week, keeping "per person" and "whole team" apart. Null when unknown.
function teamHours(workflow) {
  if (workflow.hours == null) return null;
  if (workflow.hours_basis === 'per_person') return workflow.people ? workflow.hours * workflow.people : null;
  return workflow.hours;
}

// Before any payment: is there enough to work with, is it in scope, and what is still unknown.
function readiness(intake) {
  const text = [intake.business, intake.customers, intake.goals, intake.constraints, ...intake.workflows.flatMap((w) => [w.description, w.example, w.problems])].join(' ');
  const scope = OUT_OF_SCOPE.filter(([pattern]) => pattern.test(text)).map(([, what]) => what);
  const unknown = [];
  intake.workflows.forEach((workflow, index) => {
    const name = `task ${index + 1}`;
    if (teamHours(workflow) == null) unknown.push(`the hours spent on ${name}`);
    if (workflow.hourly_cost_usd == null) unknown.push(`the hourly cost for ${name}`);
  });
  if (intake.budget_monthly_usd == null) unknown.push('a monthly budget for improvements');
  if (intake.software_spend_monthly_usd == null) unknown.push('what you pay for software today');
  if (!intake.tools.length && !intake.other_tools) unknown.push('the software you use today');
  const analyzable = intake.workflows.filter((workflow) => workflow.type !== 'other').length;
  const sufficient = intake.workflows.length > 0 && intake.workflows.every((workflow) => workflow.description) && intake.workflows.some((workflow) => (workflow.example || '').length >= 40);
  return { in_scope: scope.length === 0, scope_issues: scope, sufficient, unknown, analyzable };
}

// The complimentary preview. Descriptive only: it restates and adds up the customer's own answers, names what is unknown,
// and lists what the paid Blueprint adds. It contains no recommendation, vendor, price or plan.
function preview(intake) {
  const label = (list, key) => (list.find(([value]) => value === key) || [null, key])[1];
  const tasks = intake.workflows.map((workflow, index) => {
    const hours = teamHours(workflow);
    return {
      n: index + 1,
      title: workflow.description.length > 90 ? `${workflow.description.slice(0, 89)}…` : workflow.description,
      kind: label(WORKFLOW_TYPES, workflow.type),
      frequency: label(FREQUENCIES, workflow.frequency),
      hours_week: hours,
      monthly_hours: hours == null ? null : Math.round(hours * 52 / 12),
      monthly_time_value: hours == null || workflow.hourly_cost_usd == null ? null : Math.round(hours * 52 / 12 * workflow.hourly_cost_usd),
      researched: workflow.type !== 'other',
    };
  });
  const known = tasks.filter((task) => task.hours_week != null);
  const total = known.reduce((sum, task) => sum + task.hours_week, 0);
  const valued = tasks.filter((task) => task.monthly_time_value != null);
  const largest = known.slice().sort((a, b) => b.hours_week - a.hours_week)[0] || null;
  const check = readiness(intake);
  return {
    tasks,
    total_hours_week: known.length ? Math.round(total * 10) / 10 : null,
    total_monthly_hours: known.length ? Math.round(total * 52 / 12) : null,
    total_monthly_time_value: valued.length ? valued.reduce((sum, task) => sum + task.monthly_time_value, 0) : null,
    valued_all: valued.length === tasks.length,
    largest,
    unknown: check.unknown,
    researched: tasks.filter((task) => task.researched).length,
    note: 'This is your own information added up. Time value is the cost of staff time at the rate you gave, not cash you would save.',
  };
}

// The engine's input (services/assessmentEngine/profile.js analyzeProfile). Only what the customer said; nothing is invented.
function engineInput(intake, reference) {
  const slugs = new Set(intake.tools);
  const stack = KNOWN_TOOLS.filter(([slug]) => slugs.has(slug)).map(([slug, name]) => ({ name, slug }));
  for (const name of String(intake.other_tools || '').split(/[,;\n]/).map((item) => item.trim()).filter(Boolean).slice(0, 10)) stack.push({ name, slug: null });
  // One engine workflow per researched pattern: two answers of the same kind would double-count the same staff time.
  const seen = new Set();
  const usable = intake.workflows.filter((workflow) => workflow.type !== 'other' && !seen.has(workflow.type) && seen.add(workflow.type));
  return {
    id: reference,
    synthetic: false,
    company_name: intake.company_name || 'Your business',
    industry: intake.industry === 'other' ? '' : intake.industry,
    business_model: `${intake.business.replace(/[.\s]+$/, '')}. Customers: ${intake.customers.replace(/[.\s]+$/, '')}.`,
    people: intake.people,
    region: intake.region === 'OTHER' ? null : intake.region,
    technical: intake.technical,
    budget_monthly_usd: intake.budget_monthly_usd,
    software_spend_monthly_usd: intake.software_spend_monthly_usd,
    horizon_days: 90,
    stack,
    workflows: usable.map((workflow) => {
      const item = TAXONOMY.opportunities.find((entry) => entry.id === workflow.type);
      const hours = teamHours(workflow);
      return {
        id: workflow.type,
        function: item ? item.function : 'other',
        statement: workflow.description,
        people: workflow.people,
        hours_per_week: hours,
        hours_are_total: hours != null,
        hourly_rate_usd: workflow.hourly_cost_usd,
        volume: workflow.frequency,
        human_gate: '',
      };
    }),
    forbidden: intake.forbidden,
    goals: [intake.goals],
  };
}

module.exports = {
  INDUSTRIES, REGIONS, TECHNICAL, FREQUENCIES, HOURS_BASIS, DATA, FORBIDDEN, WORKFLOW_TYPES, KNOWN_TOOLS, MAX_WORKFLOWS,
  readQuestionnaire, conflicts, teamHours, readiness, preview, engineInput,
};
