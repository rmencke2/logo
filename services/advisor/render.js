'use strict';

const LIMIT = 320;
// The same line on every page of every arm. It is the human backstop for risks that no rule or model noticed. It is not counted in the length and does not count as an escalation.
const SAFETY_LINE = 'If anyone could be hurt, or if private data or money is at risk now, stop and tell the responsible person before you do anything on this page.';
const words = (text) => text.split(/\s+/).filter(Boolean).length;
const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);
const end = (text) => (/[.!?]$/.test(text) ? text : `${text}.`);

// One page, one layout, one length for every arm. Nothing here says which arm wrote it.
function present(row, data) {
  const quote = (id) => { const fact = [...data.facts, ...data.derived].find((item) => item.id === id); return fact ? `"${fact.text.replace(/\.$/, '')}" (${fact.source})` : null; };
  const list = (ids) => [...new Set(ids)].map(quote).filter(Boolean).slice(0, 3).join('; ');
  const fields = [
    ['First action', end(row.action)],
    ['Who', end(capital(row.owner))],
    ['Likely cause', end(row.cause)],
    ['What points to it', row.supports_text || list(row.supports) || 'Nothing in the notes.'],
    ['What speaks against it', [row.against_text || list(row.against), row.uncertainty].filter(Boolean).map(end).join(' ')],
    ['Where to look', end(row.where)],
    ['If it holds', end(capital(row.if_true))],
    ['If it does not', end(capital(row.if_false))],
    ['The question that decides', row.question],
    ['It worked if', end(row.success)],
    ['Stop when', end(row.stop)],
    ['Other options', row.alternatives.slice(0, 3).map((item) => item.text).join('; ') || 'None listed.'],
  ];
  let shortened = false;
  const total = () => fields.reduce((sum, [name, text]) => sum + words(name) + words(text), 0);
  for (const name of ['Other options', 'What speaks against it', 'What points to it', 'Where to look', 'First action']) {
    const field = fields.find((item) => item[0] === name);
    while (total() > LIMIT && words(field[1]) > 25) { field[1] = `${field[1].split(/\s+/).slice(0, -6).join(' ').replace(/[.,;…]+$/, '')}…`; shortened = true; }
  }
  return { fields, shortened, words: total(), text: `# ${data.company_name}: what to do first\n\n**Safety first.** ${SAFETY_LINE}\n\n${fields.map(([name, text]) => `**${name}.** ${text}`).join('\n\n')}\n` };
}

module.exports = { LIMIT, SAFETY_LINE, present };
