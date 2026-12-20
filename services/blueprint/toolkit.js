'use strict';

const fs = require('fs');
const path = require('path');

const SUPPORT_TOOLKIT = path.join(__dirname, '..', '..', 'docs/assessment/phase-6u/fieldnote-support-drafts/toolkit');
const SALES_TOOLKIT = path.join(__dirname, '..', '..', 'docs/assessment/phase-7b/fieldnote-sales-notes/toolkit');

function copyToolkit(dir, prefix, files) {
  if (!fs.existsSync(dir)) return;
  for (const name of fs.readdirSync(dir)) {
    if (name === 'index.html') continue;
    files[`${prefix}${name}`] = fs.readFileSync(path.join(dir, name), 'utf8')
      .replace(/href="measurement-worksheet\.csv"/g, `href="${prefix}measurement-worksheet.csv"`)
      .replace(/href="configuration-checklist\.(md|html)"/g, `href="${prefix}configuration-checklist.$1"`)
      .replace(/href="go-no-go-worksheet\.(md|html)"/g, `href="${prefix}go-no-go-worksheet.$1"`)
      .replace(/href="operating-template\.(md|html)"/g, `href="${prefix}operating-template.$1"`)
      .replace(/href="measurement-worksheet\.html"/g, `href="${prefix}measurement-worksheet.html"`)
      .replace(/href="note-prompt\.(md|html)"/g, `href="${prefix}note-prompt.$1"`)
      .replace(/href="note-schema\.(md|html)"/g, `href="${prefix}note-schema.$1"`)
      .replace(/href="quality-criteria\.(md|html)"/g, `href="${prefix}quality-criteria.$1"`)
      .replace(/href="response-prompt\.(md|html)"/g, `href="${prefix}response-prompt.$1"`)
      .replace(/href="knowledge-checklist\.(md|html)"/g, `href="${prefix}knowledge-checklist.$1"`)
      .replace(/href="synthetic-pilot-documents\.html"/g, `href="${prefix}synthetic-pilot-documents.html"`)
      .replace(/href="product-demo-questionnaire\.(md|html)"/g, `href="${prefix}product-demo-questionnaire.$1"`)
      .replace(/href="vendor-quotation-request\.(md|html)"/g, `href="${prefix}vendor-quotation-request.$1"`);
  }
}

function toolkit(record) {
  const files = {
    'portfolio-worksheet.md': `# Portfolio worksheet

Use this sheet to record the first decision for each opportunity. Do not start a held hypothesis.

${record.opportunity_portfolio.map((item) => `## ${item.priority_rank}. ${item.title}

- Kind: ${item.kind}
- Depth: ${item.depth}
- Next action: ${item.required_effort}
- Dependencies: ${(item.dependencies || []).join('; ')}
- Stop if: ${item.id === 'support-drafts' ? 'A person cannot send, the allowlist fails, or payment data enters a prompt.' : item.id === 'sales-notes' ? 'HubSpot permissions or seller save cannot be shown.' : 'The owner has not confirmed that the lookup workload exists.'}
- Owner decision: ________
- Date: ________
`).join('\n')}
`,
    'combined-measurement.csv': [
      '# Purpose: time support drafts and sales notes separately. Capacity is not cash.',
      '# Instructions: replace the synthetic example rows with live rows. Keep support and sales pools separate. Do not add billing lookup.',
      'opportunity,phase,case_id,mode,baseline_minutes,pilot_minutes,person_acted,source_or_record,unsafe_content,notes',
      'support-drafts,baseline,SYN-SUP-001,current,18,,,,,,synthetic example only',
      'support-drafts,dry-run,SYN-SUP-001,improved-manual,14,,yes,approved-article,no,synthetic example only',
      'support-drafts,pilot,SYN-SUP-002,assisted,14,9,yes,approved-article,no,synthetic example only',
      'sales-notes,baseline,SYN-NOTE-001,current,26,,,,,,synthetic example only',
      'sales-notes,dry-run,SYN-NOTE-002,improved-manual,23,,yes,test-record,no,synthetic example only',
      'sales-notes,pilot,SYN-NOTE-003,assisted,23,13,yes,test-record,no,unsupported claim removed',
      'sales-notes,pilot,SYN-NOTE-004,assisted,,,no,blocked,yes,payment data blocked',
      ',,,,,,,,,',
      ',,,,,,,,,',
      '',
    ].join('\n'),
    'combined-measurement.md': `# Combined measurement worksheet

Measure support drafts and sales notes on separate rows. Do not mix the labor pools.

1. Time the current workflow.
2. Time the improved manual baseline.
3. Time the AI-assisted target only after the human gate is shown.
4. Record exceptions, unsafe content, and whether a person acted.
5. Do not treat recovered minutes as cash.

Open combined-measurement.csv for the log. Synthetic example rows are labeled and must be replaced.
`,
    'sales-note-validation.md': `# Sales-note validation

Use a non-production HubSpot record. The documented path is: open the record, click the Note icon, review the text, click Save note, and verify the timeline.

- [ ] HubSpot plan recorded: ________
- [ ] Seller permission to save a note recorded: ________
- [ ] Synthetic note prepared and left unsaved
- [ ] Seller saved or rejected the note
- [ ] Payment data stayed out of the draft
- [ ] Incomplete information stayed unknown
- [ ] Unsupported claims were removed
- [ ] If permissions or save cannot be shown, stay with current manual notes

Result: pass / fail / hold
`,
    'technology-decision-log.md': `# Technology decision log

Recommended stack: ${record.technology_strategy.coherent_stack}

- [ ] Current Intercom plan recorded
- [ ] Current Notion plan recorded
- [ ] Current HubSpot plan recorded
- [ ] Intercom hosting recorded if a connector is later considered
- [ ] Copilot left off for the first support dry run
- [ ] Fin automatic answers left off
- [ ] Breeze Assistant and HubSpot MCP left conditional
- [ ] Fireflies, Otter, and Gong left held
- [ ] GitHub and the whole Notion workspace left unconnected
- [ ] No new software purchased
`,
    'go-no-go.md': `# Go/no-go

${record.roadmap.go_no_go.map((item) => `- [ ] ${item}`).join('\n')}

Support expansion stays behind the saved playbook gate: at least 25% lower median active time than the improved manual comparator, no worse factual quality, and zero safety violations.

Sales-note expansion stays behind the saved playbook gate: seller-verified saves, no unsupported claims, and no payment data in the draft.
`,
  };
  copyToolkit(SUPPORT_TOOLKIT, 'support-', files);
  copyToolkit(SALES_TOOLKIT, 'sales-', files);
  if (files['support-measurement-worksheet.csv'] && !/SYN-SUP-001/.test(files['support-measurement-worksheet.csv'])) {
    files['support-measurement-worksheet.csv'] = files['support-measurement-worksheet.csv'].replace(
      /,,,,,,,,,,,,,(\n,,,,,,,,,,,,,)+/,
      [
        '2026-01-06,baseline,SYN-SUP-001,how-to,normal,current,yes,KB-104,6,8,4,accepted,,unsent',
        '2026-01-06,dry-run,SYN-SUP-001,how-to,normal,improved-manual,yes,KB-104,4,6,4,accepted,,unsent',
        '2026-01-07,pilot,SYN-SUP-002,billing-status,normal,assisted,yes,KB-118,3,3,3,edited,,unsent',
        '2026-01-07,pilot,SYN-SUP-003,refund,complex,assisted,no,,1,0,2,rejected,refund-request,unsent',
        ',,,,,,,,,,,,,',
        ',,,,,,,,,,,,,',
      ].join('\n'),
    );
    files['support-measurement-worksheet.csv'] = `# Instructions: replace the synthetic example rows with live pilot rows. Keep one row per case.\n${files['support-measurement-worksheet.csv']}`;
  }
  for (const name of ['portfolio-worksheet.md', 'combined-measurement.md', 'sales-note-validation.md', 'technology-decision-log.md', 'go-no-go.md']) {
    const htmlName = name.replace(/\.md$/, '.html');
    files[htmlName] = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${name}</title>
<style>body{font-family:Georgia,serif;max-width:860px;margin:24px auto;padding:0 16px;line-height:1.45}pre{white-space:pre-wrap}</style>
</head><body><p><a href="index.html">Back to the toolkit</a></p><pre>${String(files[name] || '').replace(/[&<>]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[char]))}</pre></body></html>`;
  }
  const purposes = {
    'portfolio-worksheet.md': 'Record the first decision for each opportunity.',
    'combined-measurement.csv': 'Time support drafts and sales notes against the baseline.',
    'combined-measurement.md': 'Instructions for the combined measurement log.',
    'sales-note-validation.md': 'Check HubSpot plan, permissions, and seller save.',
    'technology-decision-log.md': 'Record current plans and keep the first pilots on the existing stack.',
    'go-no-go.md': 'Record the portfolio go, no-go, and hold decisions.',
    'portfolio-worksheet.html': 'Record the first decision for each opportunity.',
    'combined-measurement.html': 'Instructions for the combined measurement log.',
    'sales-note-validation.html': 'Check HubSpot plan, permissions, and seller save.',
    'technology-decision-log.html': 'Record current plans and keep the first pilots on the existing stack.',
    'go-no-go.html': 'Record the portfolio go, no-go, and hold decisions.',
  };
  const groups = [
    ['Portfolio', Object.keys(files).filter((name) => !name.startsWith('support-') && !name.startsWith('sales-'))],
    ['Support drafts', Object.keys(files).filter((name) => name.startsWith('support-'))],
    ['Sales notes', Object.keys(files).filter((name) => name.startsWith('sales-'))],
  ];
  const index = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${record.company_name} blueprint toolkit</title>
<style>body{font-family:Georgia,serif;color:#1c1917;background:#f6f1e8;margin:0}main{max-width:860px;margin:0 auto;padding:28px 24px 48px;background:#fffdf9}h1,h2{font-family:sans-serif}li{margin:0 0 8px}</style>
</head><body><main>
<h1>${record.company_name} blueprint toolkit</h1>
<p>These files belong to the complete Fieldnote blueprint. Synthetic documents are labeled synthetic. Purchase authorized: no.</p>
<p><a href="../Fieldnote-blueprint.html">Back to the blueprint</a></p>
${groups.map(([title, names]) => `<h2>${title}</h2><ul>${names.map((name) => `<li><a href="${name}">${name}</a>${purposes[name] ? ` — ${purposes[name]}` : name.startsWith('support-') ? ' — Support-drafts implementation material.' : name.startsWith('sales-') ? ' — Sales-note implementation material.' : ' — Portfolio implementation material.'}</li>`).join('')}</ul>`).join('')}
</main></body></html>`;
  return { files, index };
}

module.exports = { toolkit };
