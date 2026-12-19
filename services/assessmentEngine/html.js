'use strict';

const fs = require('fs');
const path = require('path');

const { renderWorkflowSvg } = require('./workflowSvg');
const LOGO = fs.readFileSync(path.join(__dirname, '..', '..', 'docs', 'assessments', 'export', 'logo.svg'), 'utf8');

function premiumDocument(report) {
  const diagrams = new Map((report.workflows || []).map((graph) => [graph.id, renderWorkflowSvg(graph)]));
  const placed = new Set();
  const body = String(report.markdown || '').split('\n').map((line) => {
    if (line.startsWith('### ')) {
      const id = line.slice(4).trim();
      const diagram = diagrams.get(id);
      if (!diagram) return `<h3>${escapeHtml(id)}</h3>`;
      if (placed.has(id)) return `<p>Workflow diagram: ${escapeHtml(id)}. It is shown once, in the workflow section.</p>`;
      placed.add(id);
      return `<h3>${escapeHtml(id)}</h3>${diagram}`;
    }
    if (line.startsWith('## ')) return `<h2>${escapeHtml(line.slice(3))}</h2>`;
    if (line.startsWith('# ')) return '';
    if (line.startsWith('- ')) return `<li>${escapeHtml(line.slice(2))}</li>`;
    if (!line.trim()) return '';
    return `<p>${escapeHtml(line)}</p>`;
  }).join('\n').replace(/(?:<li>[\s\S]*?<\/li>\n?)+/g, (block) => `<ul>${block}</ul>`);
  const banner = liveBanner(report);
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>${escapeHtml(report.company_name)} — Influzer</title>
<style>
@page { size: A4; margin: 18mm 14mm 16mm;
  @top-left { content: "Influzer assessment"; font-size: 9px; color: #78716c; }
  @top-right { content: "${escapeHtml(report.company_name || '')}"; font-size: 9px; color: #78716c; }
  @bottom-right { content: counter(page) " / " counter(pages); font-size: 9px; color: #78716c; }
}
body { margin: 0; color: #1c1917; font-family: "Segoe UI", sans-serif; line-height: 1.45; }
.brand { display: flex; gap: 8px; align-items: center; font-weight: 700; }
.brand svg { width: 28px; height: 28px; }
.brand span { color: #C65D3B; }
h1 { font-size: 28px; letter-spacing: -0.03em; margin: 8px 0; }
h2 { border-top: 2px solid #C65D3B; padding-top: 8px; break-after: avoid; }
h3 { break-after: avoid; }
table, svg, pre { break-inside: avoid; max-width: 100%; }
svg { height: auto; display: block; margin: 8px 0 8px; max-width: 100%; }
.edge-note { font-size: 10pt; margin: 2px 0; }
ul { margin: 6px 0 12px 18px; padding: 0; }
li { margin: 0 0 4px; }
table { width: 100%; border-collapse: collapse; font-size: 10pt; margin: 8px 0 16px; }
th, td { border-bottom: 1px solid #e7e5e4; text-align: left; vertical-align: top; padding: 6px 8px 6px 0; }
.banner { background: #fff4ef; border: 1px solid #C65D3B; padding: 8px 10px; }
</style></head><body>
<header class="brand">${LOGO}<div>influzer<span>.ai</span></div></header>
<p class="banner">${banner}</p>
<h1>${escapeHtml(report.company_name)}</h1>
${body}
${financeTable(report)}
<footer>influzer.ai · internal QA · not publishable · published page prices are not contracts</footer>
</body></html>`;
}

function financeTable(report) {
  const rows = (report.finance || []).map((item) => {
    const pool = item.pools?.[0];
    const terms = item.commercial || {};
    const opportunity = (report.opportunities || []).find((entry) => entry.id === item.opportunity_id);
    const title = opportunity?.kind && opportunity.kind !== 'confirmed'
      ? `Hypothesis, not a confirmed customer fact: ${opportunity.title}`
      : (opportunity?.title || item.opportunity_id);
    const weekly = pool?.weekly_usd == null ? 'Not stated' : String(pool.weekly_usd);
    const gross = terms.gross_monthly_productivity_usd == null ? 'Unknown' : String(terms.gross_monthly_productivity_usd);
    const monthly = terms.incremental_monthly_software_usd == null ? 'Unknown' : String(terms.incremental_monthly_software_usd);
    const setup = terms.one_time_setup_usd == null ? 'Unpublished' : String(terms.one_time_setup_usd);
    const firstYear = terms.first_year_investment_usd == null ? 'Conditional' : String(terms.first_year_investment_usd);
    const recurring = terms.recurring_break_even_monthly_usd == null ? 'Unknown' : String(terms.recurring_break_even_monthly_usd);
    const yearBreak = terms.first_year_break_even_monthly_usd == null ? 'Needs setup' : String(terms.first_year_break_even_monthly_usd);
    const cash = terms.realizable_cash_savings_usd == null ? 'Not established' : String(terms.realizable_cash_savings_usd);
    const budget = item.commercial_at_budget;
    const budgetCell = budget ? `$${budget.incremental_monthly_software_usd} budget assumption` : '';
    return `<tr><td>${escapeHtml(title)}</td><td>${escapeHtml(weekly)}</td><td>${escapeHtml(gross)}</td><td>${escapeHtml(monthly)}</td><td>${escapeHtml(setup)}</td><td>${escapeHtml(firstYear)}</td><td>${escapeHtml(recurring)}</td><td>${escapeHtml(yearBreak)}</td><td>${escapeHtml(cash)}</td><td>${escapeHtml(terms.price_status || 'unknown')}${budgetCell ? `; ${escapeHtml(budgetCell)}` : ''}</td></tr>`;
  }).join('');
  if (!rows) return '';
  return `<h2>Commercial figures</h2><table><thead><tr><th>Opportunity</th><th>Weekly labor</th><th>Gross monthly productivity</th><th>Monthly software</th><th>Setup</th><th>First year</th><th>Recurring break-even</th><th>First-year break-even</th><th>Cash savings</th><th>Price status</th></tr></thead><tbody>${rows}</tbody></table><p>Gross monthly productivity is capacity. Recurring break-even ignores setup. First-year break-even is lower once setup is known. Neither figure is guaranteed cash savings. A budget row is a planning assumption.</p>`;
}

function liveBanner(report) {
  if (report.generation_state === 'failed_validation' || report.generation_state === 'degraded' || report.generation_state === 'repair_required') {
    return 'Diagnostic draft. Generation did not finish a premium assessment. Not a customer deliverable.';
  }
  if (report.run?.live_validation === true && report.run?.outcome === 'rejected') {
    return 'Internal QA. This live model output was rejected by the quality harness. Not publishable.';
  }
  if (report.run?.live_validation === true) {
    return 'Internal QA. A live model ran. Not publishable until release review.';
  }
  return 'Internal QA rendering. Not publishable. Not a live model assessment.';
}

function renderHtml(report) {
  if (Array.isArray(report.workflows) && report.workflows.length && report.markdown) return premiumDocument(report);
  const findings = report.designs.map((design) => {
    const opportunity = report.opportunities.find((item) => item.id === design.opportunity_id);
    const text = design.canonical?.next_action || 'A recommendation was not completed for this opportunity.';
    return `<article class="card"><p class="kicker">${escapeHtml(opportunity?.kind || '')}</p><h3>${escapeHtml(opportunity?.title || design.opportunity_id)}</h3><p>${escapeHtml(text)}</p></article>`;
  }).join('');
  const matrix = report.opportunities.map((item) => `<tr><td>${escapeHtml(item.title)}</td><td>${escapeHtml(item.kind)}</td><td>${escapeHtml(item.complexity)}</td></tr>`).join('');
  const vendors = report.research.flatMap((bundle) => bundle.vendors.map((vendor) => `<tr><td>${escapeHtml(vendor.name)}</td><td>${escapeHtml(vendor.price_status)}</td><td>${escapeHtml(vendor.region?.status || 'unknown')}</td><td>${vendor.docs_url ? `<a href="${escapeHtml(vendor.docs_url)}">${escapeHtml(vendor.docs_url)}</a>` : ''}</td></tr>`)).join('');
  const finance = report.finance.map((item) => financeBlock(item)).join('');
  const diagrams = Array.isArray(report.workflows) && report.workflows.length
    ? report.workflows.map((graph) => renderWorkflowSvg(graph)).join('')
    : '';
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
h2 { border-top: 2px solid #C65D3B; padding-top: 8px; break-after: avoid; }
table, svg, pre { break-inside: avoid; max-width: 100%; }
svg { height: auto; }
.grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.card { border: 1px solid #e7e5e4; padding: 10px 12px; background: #fffdf9; }
.kicker { color: #C65D3B; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; }
table { width: 100%; border-collapse: collapse; font-size: 10pt; }
th, td { border-bottom: 1px solid #e7e5e4; text-align: left; vertical-align: top; padding: 6px 8px 6px 0; }
pre { white-space: pre-wrap; background: #faf7f5; border-left: 3px solid #C65D3B; padding: 10px; }
svg { display: block; margin: 8px 0 16px; }
footer.running { position: fixed; bottom: 0; left: 0; right: 0; font-size: 10px; background: #fffdf9; }
.editor { margin: 8px 0 12px; }
@media print {
  .editor { display: none; }
  footer.running { position: static; }
  body { padding-bottom: 0; }
}
</style></head><body>
<header class="brand">${LOGO}<div>influzer<span>.ai</span></div></header>
<p class="kicker">AI Business Assessment</p>
<p class="banner">${report.run ? liveBanner(report) : 'Sample assessment. Not a quotation.'}</p>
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
  const pool = item.pools[0];
  const rows = (pool?.scenarios || []).map((scenario) => `<tr><td>${scenario.id}</td><td>${scenario.share}</td><td>$${scenario.annual_usd}</td></tr>`).join('');
  const weekly = pool?.weekly_usd == null ? 'unknown' : `$${pool.weekly_usd}`;
  return `<h3>${escapeHtml(item.opportunity_id)}</h3><p>${escapeHtml(item.status)}. Weekly labor ${escapeHtml(weekly)}. Payback withheld until a verified price exists.</p><table><thead><tr><th>Scenario</th><th>Share</th><th>Annual</th></tr></thead><tbody>${rows}</tbody></table>`;
}

function escapeHtml(value) {
  return String(value || '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
}

module.exports = { renderHtml, premiumDocument, escapeHtml };
