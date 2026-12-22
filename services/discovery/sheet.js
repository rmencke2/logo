'use strict';

const { blocksMarkdown, blocksHtml } = require('../blueprint/blocks');

const STATUS = Object.freeze({ measured: 'Measured', stated: 'Customer said so', documented: 'Official page', inferred: 'Our inference', no_evidence: 'No evidence' });
const usd = (value) => `$${Number(value).toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);

// Collects the official pages a decision relies on and gives each one a label.
function sourceLabels(claims) {
  const order = [];
  const cite = (ids) => {
    const found = (ids || []).map((id) => {
      const claim = claims?.get(id);
      if (!claim) throw new Error(`Unknown claim ${id}`);
      if (claim.stale) throw new Error(`Expired claim ${id} cannot support a statement`);
      if (!order.includes(id)) order.push(id);
      return `D${order.indexOf(id) + 1}`;
    });
    return found.length ? ` [${found.join(', ')}]` : '';
  };
  return { cite, used: () => order.map((id, index) => ({ label: `D${index + 1}`, ...claims.get(id) })) };
}

function firstSteps(decision, cite = () => '') {
  const { experiment } = decision;
  return [...experiment.today.map((row) => `Today: ${row.text}${cite(row.claims)}`), ...experiment.steps];
}

// The parts of a decision that a report and the one-page sheet both print.
function decisionBlocks(decision, cite) {
  const { experiment, words, upstream } = decision;
  const supported = decision.causes.filter((row) => row.status !== 'no_evidence' || row.contrary.some((item) => item.kind !== 'reason'));
  const silent = decision.causes.filter((row) => !supported.includes(row));
  // Options whose cause has no evidence and no figure are named once instead of filling the table.
  const quiet = decision.comparison.filter((row) => row.addresses && !['integrate', 'ai', decision.option].includes(row.id) && row.most_hours_month == null && silent.some((cause) => cause.option === row.id));
  const lines = (rows) => rows.map((row) => `${row.kind === 'inferred' ? 'Our inference: ' : ''}${row.text}${cite(row.claims)}`).join(' ');
  const deciding = ['measure_first', 'measure_more'].includes(decision.status);
  return {
    glance: [{ table: { head: ['', ''], rows: [
      ['What you want', `${decision.outcome}${decision.goal ? ` You asked for: ${decision.goal.charAt(0).toLowerCase()}${decision.goal.slice(1)}.` : ''}`],
      ['How the request frames it', decision.framing],
      ['First step', `${experiment.title}.`],
      ['Who', experiment.owner + '.'],
      ['Stop when', experiment.stop],
      ['Change course if', deciding ? 'The sample points to another step in the table under "What the result leads to".' : experiment.reversal],
      ['The question that matters most', decision.question ? decision.question.text : 'Nothing further is needed for the first step.'],
    ] } }],
    causes: [
      { table: { head: ['Rank', 'Possible cause', 'Basis', 'What points to it', 'What speaks against it'], rows: supported.map((row, index) => [row.rank === decision.causes.length ? 'Last' : index + 1, row.label, STATUS[row.status], lines(row.evidence) || 'Nothing yet.', lines(row.contrary)]) } },
      ...(silent.length ? [{ text: `Nothing in the intake speaks for or against ${silent.length === 1 ? 'this' : 'these'}: ${silent.map((row) => row.plain).join(', ')}. The sample records them too.` }] : []),
    ],
    upstream: [
      { text: `${upstream.title}. ${upstream.change}` },
      { text: `Why it could matter: ${lines(decision.causes.find((row) => row.id === upstream.cause).evidence) || 'It would remove the work instead of speeding it up. No evidence supports it yet.'}` },
      ...upstream.levers.map((row) => ({ text: `Already in your software, according to the vendor: ${row.text}${cite(row.claims)} Not checked: ${row.check.charAt(0).toLowerCase()}${row.check.slice(1)}` })),
      ...(upstream.option === 'prevent' && decision.limits.some((row) => /automatic message/.test(row)) ? [{ text: decision.limits.find((row) => /automatic message/.test(row)) }] : []),
      { text: `Why it could fail: ${upstream.might_fail}` },
    ],
    experiment: [
      { steps: firstSteps(decision, cite) },
      ...(experiment.prerequisites.length ? [{ text: `Needed first: ${experiment.prerequisites.map((row, index) => (index ? row.charAt(0).toLowerCase() + row.slice(1) : row).replace(/\.$/, '')).join('; ')}.` }] : []),
      { text: `It worked if: ${experiment.success.charAt(0).toLowerCase()}${experiment.success.slice(1)}` },
      ...(experiment.size ? [{ text: experiment.size }] : []),
      { text: experiment.person_when_unsure },
    ],
    answers: !deciding ? [] : [
      { text: 'The largest cause decides the next step.' },
      { table: { head: ['If most of it is', 'Then the next step is'], rows: decision.answers.map((row) => [capital(row.finding), row.action]) } },
      { text: `If no cause reaches ${Math.round(decision.rules.small_share * 100)}%, or the largest is under ${decision.rules.small_hours_month} hours a month, keep the current process. Both limits are planning rules, not findings.` },
    ],
    options: [
      { table: { head: ['Option', 'What changes', 'Most it could free', 'Setup effort', 'New cost', 'How it could fail', 'When'], rows: decision.comparison.filter((row) => !quiet.includes(row)).map((row) => [
        row.name, `${row.change}${row.levers.map((lever) => cite(lever.claims)).join('')}`,
        row.id === 'keep' ? 'Nothing' : row.most_hours_month == null ? 'Not measured' : `${row.most_hours_month} hours a month`,
        row.effort, row.added_cost_monthly_usd == null ? 'Unknown' : row.added_cost_monthly_usd === 0 ? '$0' : `${usd(row.added_cost_monthly_usd)} a month, list price`,
        `${row.risk}${row.restricted ? ` ${row.restricted}` : ''}`, row.verdict,
      ]) } },
      ...(quiet.length ? [{ text: `Also possible, with no sign so far: ${quiet.map((row) => row.name.charAt(0).toLowerCase() + row.name.slice(1)).join('; ')}.` }] : []),
      { text: 'Setup effort is our judgment. The hours are not savings, and they overlap, so do not add them up.' },
    ],
  };
}

function moneyLines(decision) {
  const e = decision.economics;
  const { words } = decision;
  if (e.monthly_hours == null) return ['The request does not state hours, so no value is calculated.'];
  return [
    `Current work: ${e.monthly_hours} hours a month${e.monthly_labor_usd ? `, or ${usd(e.monthly_labor_usd)} at the stated rate` : ''}.${e.minutes_per_case ? ` About ${Math.round(e.minutes_per_case * 10) / 10} minutes per ${words.item}.` : ''}`,
    ...(e.minutes_to_save_per_case ? [`To free 40% of that, a change must save ${e.minutes_to_save_per_case} minutes on every ${words.item}. If it helps only half of them, it must save ${e.minutes_to_save_at_half} minutes on each. The 40% is a planning figure, not a forecast.`] : []),
    ...(e.ai_break_even?.[0] ? [`An assistant at ${usd(e.ai_monthly_usd)} a month must save ${Math.round(e.ai_break_even[0].minutes_per_month * 100) / 100} minutes a month more than the best simple method. That is ${e.ai_break_even[0].shown} minutes per ${words.item}, or ${e.ai_break_even[1].shown} if it helps half of them.`] : []),
    'Time saved is capacity, not cash. Setup time, measured savings, and cash effect are unknown.',
  ];
}

function sheet(decision, { companyName, claims = new Map(), system = null, notice = null }) {
  const { cite, used } = sourceLabels(claims);
  const part = decisionBlocks(decision, cite);
  const provenance = system ? [
    { heading: `Where the facts come from in ${system.name}` },
    { table: { head: ['Question', 'What is known', 'What to do'], rows: system.provenance.map((row) => [row.question, `${row.status === 'documented' ? '' : 'Not settled. '}${row.finding}${cite(row.claims)}`, row.action]) } },
  ] : [];
  const blocks = [
    ...(notice ? [{ text: notice }] : []),
    { text: decision.summary }, ...part.glance,
    { heading: 'First step' }, ...part.experiment,
    ...(part.answers.length ? [{ heading: 'What the result leads to' }, ...part.answers] : []),
    { heading: 'Possible causes' }, ...part.causes,
    { heading: 'The opportunity you did not ask about' }, ...part.upstream,
    { heading: 'Options compared' }, ...part.options,
    { heading: 'Numbers' }, { list: moneyLines(decision) },
    ...provenance,
    { heading: 'What we know' }, { list: decision.facts.map((row) => `${row.text} (${row.source})${cite(row.claims)}`) },
    { heading: 'What nobody knows yet' }, { list: decision.unknowns },
    { heading: 'Limits' }, { list: decision.limits },
  ];
  const sources = used();
  if (sources.length) blocks.push({ heading: 'Official pages used' }, { list: sources.map((row) => `${row.label}. "${row.excerpt}" ${row.source_url}, read ${row.retrieved_at.slice(0, 10)}.`) }, { text: 'An official page does not prove how this account is set up.' });
  const title = `${companyName}: what to do first`;
  const css = 'body{font-family:Georgia,serif;color:#1c1917;max-width:960px;margin:24px auto;padding:0 20px;line-height:1.45}h1,h4{font-family:sans-serif}table{border-collapse:collapse;width:100%;font-size:13px}th,td{border:1px solid #d6d3d1;padding:6px;text-align:left;vertical-align:top}tr{break-inside:avoid}li{margin:0 0 6px}';
  const esc = (value) => String(value).replace(/[&<>"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[char]));
  return {
    blocks, sources,
    markdown: `# ${title}\n\n${blocksMarkdown(blocks).replace(/^\|  \|  \|$/m, '| Topic | Answer |').replace(/^#### /gm, '## ')}\n`,
    html: `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${css}</style></head><body><h1>${esc(title)}</h1>\n${blocksHtml(blocks)}\n</body></html>\n`,
  };
}

module.exports = { sheet, decisionBlocks, firstSteps, moneyLines, sourceLabels };
