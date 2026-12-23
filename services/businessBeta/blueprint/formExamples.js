'use strict';
// Four made-up businesses for /business-assessment/examples. Field names and choices are the form's own, and the tests
// run every example through the form's checks.
const q = require('./questionnaire');

const EXAMPLES = [
  { id: 'trades', name: 'A plumbing company', point: 'Quotes that go out too late', why: 'One task, described from a real day, with the people, the paper and the delay in it.', answers: {
    business: 'Plumbing and heating repairs and bathroom installations. We work from one depot and four vans.',
    customers: 'Homeowners and small landlords within about 20 miles. Most find us by recommendation.',
    industry: 'other', people: '8', region: 'UK',
    goals: 'Send quotes within two days of a visit, and stop losing jobs because we answer too slowly.',
    constraints: 'It must work on a phone. Our plumbers will not fill in long forms.', forbidden: ['auto_send'],
    w1_description: 'Writing quotes after a site visit. The plumber takes notes and photos, and the office turns them into a quote and emails it.', w1_type: 'other',
    w1_example: 'On Thursday a plumber looked at a bathroom job and wrote the sizes on paper. The office got the note on Monday, two sizes were missing, and it took three calls to get them. The quote went out on Wednesday. The customer had already picked someone else.',
    w1_frequency: 'daily', w1_hours: '12', w1_hours_basis: 'total', w1_people: '3', w1_hourly_cost: '35',
    w1_system: 'Paper notes, phone photos, then a Word template', w1_handoffs: 'From the plumber to the office, and then to the owner, who checks the price', w1_problems: 'Missing sizes, quotes sent late, and nobody follows up on old quotes',
    technical: 'none', tools: ['xero'], other_tools: 'Word, Outlook, WhatsApp', software_spend: '120', budget: '150', data: 'paper',
    tried: 'We tried a job management app last year. The plumbers stopped using it after two weeks because it had too many fields.' } },
  { id: 'shop', name: 'An online shop', point: 'The same customer questions, every day', why: 'Two tasks. The second is short, and that is fine: only the first needs a full story.', answers: {
    business: 'Garden furniture and outdoor lighting, sold through our own online store and shipped from one warehouse.',
    customers: 'Homeowners in Germany, Austria and the Netherlands. The busiest months are March to July.',
    industry: 'ecommerce', people: '14', region: 'EU',
    goals: 'Get through spring without hiring temporary support staff, and answer customers the same day.',
    constraints: 'Customer data must stay in the EU.', forbidden: ['auto_refund'],
    w1_description: 'Answering customer emails about delivery dates, missing parts and how to assemble the furniture.', w1_type: 'support-drafts',
    w1_example: 'Last Monday we had 55 emails after the weekend. About half asked when the order would arrive. Two of us looked up each order, copied the tracking link and wrote a reply. We finished at 3 pm, and two customers had written again by then.',
    w1_frequency: 'daily', w1_hours: '25', w1_hours_basis: 'total', w1_people: '3', w1_hourly_cost: '28',
    w1_system: 'Shopify and a shared Gmail inbox', w1_handoffs: 'Questions about missing parts wait for the warehouse to check the shelf', w1_problems: 'Two people sometimes answer the same email, and assembly questions get different answers',
    w2_description: 'Counting stock in the warehouse and correcting the numbers in the store.', w2_type: 'inventory-count',
    w2_example: 'In the last count, 12 lamps were missing on the shelf but still for sale online. We had to cancel three orders.', w2_frequency: 'monthly', w2_hours: '2', w2_hours_basis: 'total',
    technical: 'ops', tools: ['shopify', 'gmail', 'klaviyo'], software_spend: '650', budget: '400', data: 'organized',
    tried: 'We wrote standard replies in a document, but people forget to use them.' } },
  { id: 'books', name: 'A bookkeeping firm', point: 'Chasing clients for missing papers', why: 'The hours are given per person, and what must stay with a human is stated clearly.', answers: {
    business: 'Monthly bookkeeping, VAT returns and payroll for small companies, at a fixed monthly fee.',
    customers: 'About 70 local businesses, mostly restaurants, builders and shops.',
    industry: 'accounting', people: '6', region: 'EU',
    goals: 'Close every client by the 10th of the month without working evenings.',
    constraints: 'Client documents are confidential and may not be used to train AI models.', forbidden: ['auto_send', 'auto_post_ledger'],
    w1_description: 'Asking clients for missing receipts and invoices, and keeping track of who has sent what.', w1_type: 'client-email-draft',
    w1_example: 'On the 5th, 22 clients still had papers missing. I went through each client in Xero, wrote 22 separate emails and noted it in a spreadsheet. Nine did not answer, so I wrote again on the 9th. One client sent phone photos that we could not read.',
    w1_frequency: 'weekly', w1_hours: '5', w1_hours_basis: 'per_person', w1_people: '4', w1_hourly_cost: '45',
    w1_system: 'Xero, Outlook and a spreadsheet', w1_handoffs: 'It waits for the client, often for more than a week', w1_problems: 'We ask for things the client already sent, and reminders are forgotten when someone is away',
    technical: 'ops', tools: ['xero', 'google-drive'], other_tools: 'Outlook, Excel', software_spend: '500', budget: '200', data: 'scattered',
    tried: 'A shared upload folder. Around half of the clients use it.' } },
  { id: 'agency', name: 'A small marketing agency', point: 'Monthly reports that eat a week', why: 'Work that happens once a month. The hours are an average per week, because that is what the form asks for.', answers: {
    business: 'Social media, newsletters and online advertising for hotels and restaurants, on monthly contracts.',
    customers: 'Owners and managers of 18 independent hotels and restaurants. They have little time and want short answers.',
    industry: 'agency', people: '5', region: 'US',
    goals: 'Spend less time building reports and more time on advice the clients notice.',
    w1_description: 'Making a monthly results report for each client: collecting numbers, building slides and writing a short comment.', w1_type: 'other',
    w1_example: 'For last month, two of us spent most of the first week on 18 reports. We copied numbers from four different tools into slides. One report had the wrong month in a chart, and the client noticed before we did.',
    w1_frequency: 'monthly', w1_hours: '12', w1_hours_basis: 'total', w1_people: '2', w1_hourly_cost: '50',
    w1_system: 'Google Slides and a spreadsheet', w1_handoffs: 'The owner reads every report before it is sent', w1_problems: 'Copying mistakes, and the comments sound the same every month',
    technical: 'ops', tools: ['mailchimp', 'google-drive', 'notion'], other_tools: 'Canva, Google Analytics', budget: '100', data: 'scattered',
    tried: 'A dashboard tool, but the clients never opened it.' } },
];

const names = (list, value) => [].concat(value || []).map((key) => (list.find(([id]) => id === key) || [key, key])[1]);
const pick = (list, value) => names(list, value).join('; ');
const usd = (value) => (value ? `$${value}` : '');
// Label, answer, and whether it is the story of the last time.
const task = (a, n) => [
  ['What is the task?', a[`${n}_description`]],
  ['Which is closest?', pick(q.WORKFLOW_TYPES, a[`${n}_type`])],
  ['Describe the last time it happened', a[`${n}_example`], true],
  ['How often does it happen?', pick(q.FREQUENCIES, a[`${n}_frequency`])],
  ['Hours a week', a[`${n}_hours`]],
  ['Those hours are for', pick(q.HOURS_BASIS, a[`${n}_hours_basis`])],
  ['People who do it', a[`${n}_people`]],
  ['Rough hourly cost, USD', usd(a[`${n}_hourly_cost`])],
  ['Which system or tool is it done in?', a[`${n}_system`]],
  ['Where does it wait, or pass between people?', a[`${n}_handoffs`]],
  ['What goes wrong: errors, rework, complaints?', a[`${n}_problems`]],
];
const partsOf = (a) => [
  ['Your business', [
    ['What do you sell?', a.business],
    ['Who are your customers?', a.customers],
    ['Closest industry', pick(q.INDUSTRIES, a.industry)],
    ['People in the business', a.people],
    ['Where do you operate?', pick(q.REGIONS, a.region)],
    ['What do you most want to improve in the next few months?', a.goals],
    ['Any rules or limits we should respect?', a.constraints],
    ['Things software must never do on its own', pick(q.FORBIDDEN, a.forbidden)],
  ]],
  ['Task 1', task(a, 'w1')],
  ...(a.w2_description ? [['Task 2', task(a, 'w2')]] : []),
  ['Tools and budget', [
    ['Who could set new things up?', pick(q.TECHNICAL, a.technical)],
    ['Software you use today', names(q.KNOWN_TOOLS, a.tools).join(', ')],
    ['Other software, separated by commas', a.other_tools],
    ['Software spend a month, USD', usd(a.software_spend)],
    ['Monthly budget for improvements, USD', usd(a.budget)],
    ['Where does the information for this work live?', pick(q.DATA, a.data)],
    ['What have you already tried?', a.tried],
  ]],
].map(([title, rows]) => ({ title, rows: rows.filter(([, value]) => value).map(([label, value, story]) => ({ label, value, story: Boolean(story) })) }));

module.exports = Object.freeze(EXAMPLES.map((example) => ({ ...example, parts: partsOf(example.answers) })));
