'use strict';

const fs = require('fs');
const path = require('path');
const { generateToolkit } = require('../playbook/toolkit');

const escapeText = (value) => String(value).replace(/[&<>]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[char]));

function addPrefixed(name, body, prefix, files) {
  files[`${prefix}${name}`] = body.replace(/href="([^"]+)"/g, (match, href) => {
    if (/^(https?:|mailto:|#)/i.test(href) || href.startsWith(prefix)) return match;
    return `href="${prefix}${href}"`;
  });
}

function copyToolkit(source, files) {
  // Rebuilding from the saved playbook picks up generator fixes that the saved files predate.
  if (source.regenerate) {
    for (const asset of generateToolkit(JSON.parse(fs.readFileSync(source.packet, 'utf8'))).assets) addPrefixed(asset.file, asset.body, source.prefix, files);
    return;
  }
  if (!source.toolkit || !fs.existsSync(source.toolkit)) return;
  for (const name of fs.readdirSync(source.toolkit)) {
    if (name !== 'index.html') addPrefixed(name, fs.readFileSync(path.join(source.toolkit, name), 'utf8'), source.prefix, files);
  }
}

// A decision packet brings its own sheets, grouped by when they are needed.
function decisionToolkit(record) {
  if (record.toolkit_records.subject !== record.subject) throw new Error('The toolkit records were not made for this customer and workflow');
  const files = {};
  const groups = record.toolkit_records.groups.filter(([, entries]) => Object.keys(entries).length).map(([title, entries]) => {
    for (const [name, body] of Object.entries(entries)) {
      files[name] = body;
      if (name.endsWith('.md')) files[name.replace(/\.md$/, '.html')] = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${name.replace(/\.md$/, '')}</title>
<style>body{font-family:Georgia,serif;max-width:860px;margin:24px auto;padding:0 16px;line-height:1.45}pre{white-space:pre-wrap;font-family:inherit}table{border-collapse:collapse;font-size:13px}th,td{border:1px solid #d6d3d1;padding:6px;text-align:left;vertical-align:top}</style>
</head><body><p><a href="index.html">Back to the toolkit</a></p>${record.toolkit_records.html?.[name.replace(/\.md$/, '.html')] || `<pre>${escapeText(body)}</pre>`}</body></html>`;
    }
    return `<h2>${title}</h2><ul>${Object.keys(entries).map((name) => `<li><a href="${name.replace(/\.md$/, '.html')}">${name.replace(/\.(md|csv)$/, '').replace(/-/g, ' ')}</a>${name.endsWith('.md') ? ` (<a href="${name}">text</a>)` : ' (sheet)'}</li>`).join('')}</ul>`;
  });
  const index = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeText(record.company_name)} toolkit</title>
<style>body{font-family:Georgia,serif;color:#1c1917;background:#f6f1e8;margin:0}main{max-width:860px;margin:0 auto;padding:28px 24px 48px;background:#fffdf9}h1,h2{font-family:sans-serif}li{margin:0 0 8px}</style>
</head><body><main>
<h1>${escapeText(record.company_name)} toolkit</h1>
<p>${escapeText(record.executive_decision_summary)}</p>
<p>Purchase authorized: no. <a href="../${record.company_name.replace(/\s+/g, '-')}-blueprint.html">Back to the report</a></p>
${groups.join('\n')}
</main></body></html>`;
  return { files, index };
}

function toolkit(record) {
  if (record.presentation === 'decision') return decisionToolkit(record);
  const sources = record.playbook_sources || [];
  const files = {
    'portfolio-worksheet.md': `# Portfolio worksheet

Use this sheet to record the first decision for each opportunity. Do not start a held hypothesis.

${record.opportunity_portfolio.map((item) => `## ${item.priority_rank}. ${item.title}

- Kind: ${item.kind}
- Depth: ${item.depth}
- Next action: ${item.required_effort}
- Dependencies: ${(item.dependencies || []).join('; ')}
- Stop if: ${item.id === 'support-drafts' ? 'A person cannot send, the allowlist fails, or payment data enters a prompt.' : item.id === 'sales-notes' ? 'HubSpot permissions or seller save cannot be shown.' : item.kind !== 'confirmed' ? 'The owner has not confirmed that the hypothesized workload exists.' : 'The human gate or required permissions cannot be shown.'}
- Owner decision: ________
- Date: ________
`).join('\n')}
`,
    'combined-measurement.csv': [
      `# Purpose: time each confirmed opportunity separately. Capacity is not cash.`,
      `# Instructions: replace the synthetic example rows with live rows. Keep labor pools separate. Do not add held hypotheses.`,
      'opportunity,phase,case_id,mode,baseline_minutes,pilot_minutes,person_acted,source_or_record,unsafe_content,notes',
      ...(record.company_name === 'Fieldnote'
        ? [
          'support-drafts,baseline,SYN-SUP-001,current,18,,,,,,synthetic example only',
          'support-drafts,dry-run,SYN-SUP-001,improved-manual,14,,yes,approved-article,no,synthetic example only',
          'support-drafts,pilot,SYN-SUP-002,assisted,14,9,yes,approved-article,no,synthetic example only',
          'sales-notes,baseline,SYN-NOTE-001,current,26,,,,,,synthetic example only',
          'sales-notes,dry-run,SYN-NOTE-002,improved-manual,23,,yes,test-record,no,synthetic example only',
          'sales-notes,pilot,SYN-NOTE-003,assisted,23,13,yes,test-record,no,unsupported claim removed',
          'sales-notes,pilot,SYN-NOTE-004,assisted,,,no,blocked,yes,payment data blocked',
        ]
        : (record.customer_facts?.workflows || []).map((workflow, index) => `${workflow.id},baseline,SYN-${index + 1},current,,,,,,,synthetic example only`)),
      ',,,,,,,,,',
      ',,,,,,,,,',
      '',
    ].join('\n'),
    'combined-measurement.md': `# Combined measurement worksheet

Measure each confirmed opportunity on separate rows. Do not mix the labor pools.

1. Time the current workflow.
2. Time the improved manual baseline.
3. Time the AI-assisted target only after the human gate is shown.
4. Record exceptions, unsafe content, and whether a person acted.
5. Do not treat recovered minutes as cash.

Open combined-measurement.csv for the log. Synthetic example rows are labeled and must be replaced.
`,
    'technology-decision-log.md': `# Technology decision log

Recommended stack: ${record.technology_strategy.coherent_stack}

${(record.customer_facts?.stack || []).map((name) => `- [ ] Current ${name} plan recorded`).join('\n')}
${(record.solution_architect?.decisions || []).map((item) => `- [ ] ${item}`).join('\n')}
- [ ] No new software purchased
- [ ] Production remains unauthorized
- [ ] Purchase remains unauthorized
`,
    'go-no-go.md': `# Go/no-go

${record.roadmap.go_no_go.map((item) => `- [ ] ${item}`).join('\n')}
`,
  };
  if (record.company_name === 'Fieldnote') {
    files['sales-note-validation.md'] = `# Sales-note validation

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
`;
    files['sales-note-validation.html'] = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>sales-note-validation</title>
<style>body{font-family:Georgia,serif;max-width:860px;margin:24px auto;padding:0 16px;line-height:1.45}pre{white-space:pre-wrap}</style>
</head><body><p><a href="index.html">Back to the toolkit</a></p><pre>${files['sales-note-validation.md'].replace(/[&<>]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[char]))}</pre></body></html>`;
    files['go-no-go.md'] += `
Support expansion stays behind the saved playbook gate: at least 25% lower median active time than the improved manual comparator, no worse factual quality, and zero safety violations.

Sales-note expansion stays behind the saved playbook gate: seller-verified saves, no unsupported claims, and no payment data in the draft.
`;
  }
  for (const source of sources) {
    copyToolkit(source, files);
  }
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
  if (record.solution_architect?.prompt) {
    const architect = record.solution_architect;
    files['ai-draft-prompt.md'] = `# Drafting prompt

This prompt is a hypothesis for a staff-operated assistant. Paste only the approved fields. Do not paste customer names, contact details, payment data, or credentials.

${architect.prompt}
`;
    files['ai-draft-example.md'] = `# Synthetic example

This example is synthetic. It is not a customer record.

## Input

${architect.example?.input || ''}

## Output

${architect.example?.output || ''}
`;
    files['ai-draft-safeguards.md'] = `# Safeguards

${(architect.safeguards || []).map((item) => `- ${item}`).join('\n')}

Purchase authorized: no. Production authorized: no.
`;
    Object.assign(files, architect.toolkit_files || {});
  }
  // Approved saved replies and their test cases replace the older reply templates, classification sheet, and record cards.
  // Two sets of wording would contradict each other.
  if (files['saved-replies.md']) {
    for (const name of Object.keys(files)) if (/(response-templates|ticket-classification|synthetic-pilot-documents)\.(md|html)$/.test(name)) delete files[name];
  }
  const markdownNames = Object.keys(files).filter((name) => name.endsWith('.md') && !name.includes('/'));
  for (const name of markdownNames) {
    if (name.startsWith('support-') || name.startsWith('sales-') || name.startsWith('bills-') || name.startsWith('status-') || name.startsWith('ship-')) continue;
    const htmlName = name.replace(/\.md$/, '.html');
    files[htmlName] = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${name}</title>
<style>body{font-family:Georgia,serif;max-width:860px;margin:24px auto;padding:0 16px;line-height:1.45}pre{white-space:pre-wrap}</style>
</head><body><p><a href="index.html">Back to the toolkit</a></p><pre>${String(files[name] || '').replace(/[&<>]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[char]))}</pre></body></html>`;
  }
  const groups = [
    ['Portfolio', Object.keys(files).filter((name) => !sources.some((source) => name.startsWith(source.prefix)))],
    ...sources.map((source) => [source.id, Object.keys(files).filter((name) => name.startsWith(source.prefix))]),
  ];
  const index = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${record.company_name} blueprint toolkit</title>
<style>body{font-family:Georgia,serif;color:#1c1917;background:#f6f1e8;margin:0}main{max-width:860px;margin:0 auto;padding:28px 24px 48px;background:#fffdf9}h1,h2{font-family:sans-serif}li{margin:0 0 8px}</style>
</head><body><main>
<h1>${record.company_name} blueprint toolkit</h1>
<p>These files belong to the complete ${record.company_name} blueprint. Synthetic documents are labeled synthetic. Purchase authorized: no.</p>
<p><a href="../${String(record.company_name || 'blueprint').replace(/\s+/g, '-')}-blueprint.html">Back to the blueprint</a></p>
${groups.map(([title, names]) => `<h2>${title}</h2><ul>${names.map((name) => `<li><a href="${name}">${name}</a></li>`).join('')}</ul>`).join('')}
</main></body></html>`;
  return { files, index };
}

module.exports = { toolkit };
