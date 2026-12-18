'use strict';

const fs = require('fs');
const path = require('path');

const LOGO = fs.readFileSync(path.join(__dirname, '..', '..', 'docs', 'assessments', 'export', 'logo.svg'), 'utf8');

function renderHtml(report) {
  const findings = report.designs.map((design) => {
    const opportunity = report.opportunities.find((item) => item.id === design.opportunity_id);
    return `<article class="card"><p class="kicker">${escapeHtml(opportunity?.kind || '')}</p><h3>${escapeHtml(opportunity?.title || design.opportunity_id)}</h3><p>${escapeHtml(design.paths.find((item) => item.status === 'recommended')?.reason || design.blocker || '')}</p></article>`;
  }).join('');
  const matrix = report.opportunities.map((item) => `<tr><td>${escapeHtml(item.title)}</td><td>${escapeHtml(item.kind)}</td><td>${escapeHtml(item.complexity)}</td></tr>`).join('');
  const vendors = report.research.flatMap((bundle) => bundle.vendors.map((vendor) => `<tr><td>${escapeHtml(vendor.name)}</td><td>${escapeHtml(vendor.price_status)}</td><td>${escapeHtml(vendor.region?.status || 'unknown')}</td><td>${vendor.docs_url ? `<a href="${escapeHtml(vendor.docs_url)}">${escapeHtml(vendor.docs_url)}</a>` : ''}</td></tr>`)).join('');
  const finance = report.finance.map((item) => financeBlock(item)).join('');
  const diagrams = report.designs.map((design) => workflowSvg(design)).join('');
  const prompts = report.plans.map((plan) => `<pre>${escapeHtml(plan.prompt)}</pre>`).join('');
  const data = escapeHtml(JSON.stringify(report.finance.map((item) => ({
    id: item.opportunity_id,
    conditional: Boolean(item.conditional),
    weekly: item.pools[0]?.weekly_usd || null,
    rate: item.hourly_rate_usd || null,
  }))));
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>${escapeHtml(report.company_name)} — Influzer</title>
<style>
@page { size: A4; margin: 16mm 14mm 18mm; }
body { margin: 0; color: #1c1917; font-family: "Segoe UI", sans-serif; line-height: 1.45; padding-bottom: 32px; }
header, footer.running { color: #44403c; }
.brand { display: flex; gap: 8px; align-items: center; font-weight: 700; }
.brand svg { width: 28px; height: 28px; }
.brand span { color: #C65D3B; }
h1 { font-size: 28px; letter-spacing: -0.03em; margin: 8px 0; }
h2 { border-top: 2px solid #C65D3B; padding-top: 8px; }
.grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.card { border: 1px solid #e7e5e4; padding: 10px 12px; background: #fffdf9; }
.kicker { color: #C65D3B; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; }
table { width: 100%; border-collapse: collapse; font-size: 10pt; }
th, td { border-bottom: 1px solid #e7e5e4; text-align: left; vertical-align: top; padding: 6px 8px 6px 0; }
pre { white-space: pre-wrap; background: #faf7f5; border-left: 3px solid #C65D3B; padding: 10px; }
svg { display: block; margin: 8px 0 16px; }
footer.running { position: fixed; bottom: 0; left: 0; right: 0; font-size: 10px; background: #fffdf9; }
.editor { margin: 8px 0 12px; }
@media print { .editor { display: none; } }
</style></head><body>
<header class="brand">${LOGO}<div>influzer<span>.ai</span></div></header>
<p class="kicker">AI Business Assessment</p>
<h1>${escapeHtml(report.company_name)}</h1>
<p>${escapeHtml(report.summary || '')}</p>
<h2>Findings</h2>
<div class="grid">${findings}</div>
<h2>Workflow</h2>
${diagrams}
<h2>Opportunity matrix</h2>
<table><thead><tr><th>Opportunity</th><th>Class</th><th>Effort</th></tr></thead><tbody>${matrix}</tbody></table>
<h2>Vendors</h2>
<table><thead><tr><th>Vendor</th><th>Price</th><th>Region</th><th>Source</th></tr></thead><tbody>${vendors}</tbody></table>
<h2>Finance</h2>
${finance}
<div class="editor"><label>Hours for the first pool <input id="hours" type="number" min="0" step="0.5"></label> <output id="out"></output></div>
<h2>Prompts</h2>
${prompts}
<footer class="running">influzer.ai · sample · prices not verified</footer>
<script type="application/json" id="finance">${data}</script>
<script>
const pools = JSON.parse(document.getElementById('finance').textContent);
const input = document.getElementById('hours');
const out = document.getElementById('out');
const first = pools[0];
if (!first || first.weekly == null || first.conditional || first.rate == null) {
  input.disabled = true;
  out.textContent = first && first.conditional ? 'Conditional opportunity. Not a forecast.' : 'No editable pool.';
} else {
  input.addEventListener('input', () => {
    const hours = Number(input.value);
    if (!Number.isFinite(hours) || hours < 0) { out.textContent = ''; return; }
    const weekly = Math.round(hours * first.rate * 100) / 100;
    const base = Math.round(weekly * 0.4 * 52 * 100) / 100;
    out.textContent = 'Base annual $' + base + ' from weekly $' + weekly + '.';
  });
}
</script>
</body></html>`;
}

function financeBlock(item) {
  const rows = (item.pools[0]?.scenarios || []).map((scenario) => `<tr><td>${scenario.id}</td><td>${scenario.share}</td><td>$${scenario.annual_usd}</td></tr>`).join('');
  return `<h3>${escapeHtml(item.opportunity_id)}</h3><p>${escapeHtml(item.status)}. Payback withheld.</p><table><thead><tr><th>Scenario</th><th>Share</th><th>Annual</th></tr></thead><tbody>${rows}</tbody></table>`;
}

function workflowSvg(design) {
  const current = 'Now: a person, existing system';
  const next = design.recommended === 'mcp_agent' ? 'Next: read tools, person approves' : 'Next: person keeps the system';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="88" role="img" aria-label="Workflow"><rect x="8" y="16" width="280" height="56" fill="#fffdf9" stroke="#e7e5e4"/><rect x="340" y="16" width="280" height="56" fill="#fff7f4" stroke="#C65D3B"/><text x="20" y="48" font-size="12" font-family="sans-serif">${escapeHtml(current)}</text><text x="352" y="48" font-size="12" font-family="sans-serif">${escapeHtml(next)}</text></svg>`;
}

function escapeHtml(value) {
  return String(value || '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
}

module.exports = { renderHtml, escapeHtml };
