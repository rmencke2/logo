'use strict';

const fs = require('fs');
const path = require('path');

const SUPPORT_TOOLKIT = path.join(__dirname, '..', '..', 'docs/assessment/phase-6u/fieldnote-support-drafts/toolkit');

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
      'opportunity,case_alias,path,baseline_minutes,pilot_minutes,person_acted,source_or_record,unsafe_content,notes',
      'support-drafts,example-only,current,,,,,,,',
      'support-drafts,example-only,improved-manual,,,,,,,',
      'support-drafts,example-only,assisted,,,,,,,',
      'sales-notes,example-only,current,,,,,,,',
      'sales-notes,example-only,validation,,,,,,,',
      '',
    ].join('\n'),
    'sales-note-validation.md': `# Sales-note validation

This check does not invent a HubSpot click path. Use a non-production record.

- [ ] HubSpot plan recorded: ________
- [ ] Seller permission to save a note recorded: ________
- [ ] Synthetic note prepared and left unsaved
- [ ] Seller saved or rejected the note
- [ ] Payment data stayed out of the draft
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
- [ ] GitHub and the whole Notion workspace left unconnected
- [ ] No new software purchased
`,
    'go-no-go.md': `# Go/no-go

${record.roadmap.go_no_go.map((item) => `- [ ] ${item}`).join('\n')}

Support expansion stays behind the saved playbook gate: at least 25% lower median active time than the improved manual comparator, no worse factual quality, and zero safety violations.
`,
  };
  if (fs.existsSync(SUPPORT_TOOLKIT)) {
    for (const name of fs.readdirSync(SUPPORT_TOOLKIT)) {
      if (name === 'index.html') continue;
      files[`support-${name}`] = fs.readFileSync(path.join(SUPPORT_TOOLKIT, name), 'utf8')
        .replace(/href="measurement-worksheet\.csv"/g, 'href="support-measurement-worksheet.csv"')
        .replace(/href="configuration-checklist\.(md|html)"/g, 'href="support-configuration-checklist.$1"')
        .replace(/href="go-no-go-worksheet\.(md|html)"/g, 'href="support-go-no-go-worksheet.$1"')
        .replace(/href="operating-template\.(md|html)"/g, 'href="support-operating-template.$1"')
        .replace(/href="measurement-worksheet\.html"/g, 'href="support-measurement-worksheet.html"');
    }
  }
  const purposes = {
    'portfolio-worksheet.md': 'Record the first decision for each opportunity.',
    'combined-measurement.csv': 'Time support drafts and sales-note validation against the baseline.',
    'sales-note-validation.md': 'Check HubSpot plan, permissions, and seller save without inventing a click path.',
    'technology-decision-log.md': 'Record current plans and keep the first pilots on the existing stack.',
    'go-no-go.md': 'Record the portfolio go, no-go, and hold decisions.',
  };
  const index = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${record.company_name} blueprint toolkit</title>
<style>body{font-family:Georgia,serif;color:#1c1917;background:#f6f1e8;margin:0}main{max-width:860px;margin:0 auto;padding:28px 24px 48px;background:#fffdf9}h1{font-family:sans-serif}li{margin:0 0 8px}</style>
</head><body><main>
<h1>${record.company_name} blueprint toolkit</h1>
<p>These files belong to the complete Fieldnote blueprint. Synthetic documents are labeled synthetic. Purchase authorized: no.</p>
<ul>${Object.keys(files).map((name) => `<li><a href="${name}">${name}</a>${purposes[name] ? ` — ${purposes[name]}` : name.startsWith('support-') ? ' — Saved support-drafts implementation material.' : ''}</li>`).join('')}</ul>
</main></body></html>`;
  return { files, index };
}

module.exports = { toolkit };
