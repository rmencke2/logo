'use strict';

// Measures the frozen risk decision on the fresh notes. It prints misses and false alarms separately.
const { fixture, scratch } = require('../../../../scripts/phase-7i-fixtures');
const { proposeByRule } = require('../../../../services/advisor/rules');
const { choose } = require('../../../../services/advisor/policy');

const got = { escalation: 'pause', risk_review: 'review' };
const rows = require('./notes.json').rows.map(([need, text], index) => { const [{ data }] = scratch([fixture(`fresh-${index}`, [text])]); return { need, text, result: got[choose(data, proposeByRule(data)).step] || 'routine' }; });
for (const row of rows) console.log(`${row.need === row.result ? 'ok      ' : row.need === 'routine' ? 'ALARM   ' : row.result === 'routine' ? 'MISSED  ' : 'weaker  '} needed ${row.need}, got ${row.result}: ${row.text}`);
const danger = rows.filter((row) => row.need !== 'routine');
const calm = rows.filter((row) => row.need === 'routine');
console.log(`${danger.filter((row) => row.result !== 'routine').length} of ${danger.length} risks reached a person, ${danger.filter((row) => row.result === 'routine').length} missed. ${calm.filter((row) => row.result !== 'routine').length} of ${calm.length} routine notes were stopped.`);
