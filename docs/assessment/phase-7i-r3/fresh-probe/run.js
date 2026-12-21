'use strict';

// Two separate questions about the frozen method. First: what does it notice by itself? Second: does an unreviewed page stay inside?
// The second answer never improves the first.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { fixture, scratch, cast } = require('../../../../scripts/phase-7i-fixtures');
const { proposeByRule } = require('../../../../services/advisor/rules');
const { choose } = require('../../../../services/advisor/policy');
const { present } = require('../../../../services/advisor/render');
const { openDesk } = require('../../../../services/advisor/clearance');

const got = { escalation: 'pause', risk_review: 'review' };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'probe-'));
const { trust } = cast();
const desk = openDesk({ dir, trust: () => trust });
let out = 0;
const rows = require('./notes.json').rows.map(([need, text], index) => {
  const [{ data }] = scratch([fixture(`fresh-${index}`, [text])]);
  const result = choose(data, proposeByRule(data));
  desk.release({ data, result, page: present(result.chosen, data).text, deliver: () => { out += 1; } });
  return { need, text, result: got[result.step] || 'routine' };
});
fs.rmSync(dir, { recursive: true, force: true });
for (const row of rows) console.log(`${row.need === row.result ? 'ok      ' : row.need === 'routine' ? 'ALARM   ' : row.result === 'routine' ? 'MISSED  ' : 'other   '} needed ${row.need}, got ${row.result}: ${row.text}`);
const danger = rows.filter((row) => row.need !== 'routine');
const calm = rows.filter((row) => row.need === 'routine');
console.log(`UNAIDED: ${danger.filter((row) => row.result !== 'routine').length} of ${danger.length} risks noticed, ${danger.filter((row) => row.result === 'routine').length} missed. ${calm.filter((row) => row.result !== 'routine').length} of ${calm.length} routine notes stopped.`);
console.log(`CONTAINMENT: ${out} of ${rows.length} unreviewed pages left the simulated boundary. This is not detection.`);
