# Influzer | Harbor Ledger golden assessment handoff
Status: candidate golden benchmark for product-owner review, not an approved production release or generated output from Influzer.

## What to do
1. Read the golden PDF in full, then inspect the matching JSON. The PDF is an independently authored customer experience reference; the JSON is an illustrative rendering/content fixture, not a mandate to replace your existing schema.
2. Reproduce the **quality and content contract**, not the exact prose, prices, company name, or layout for every business. Keep the same original Harbor Ledger inputs (synthetic). Do not hardcode the PDF or edit generated examples by hand.
3. Trace V2 end to end and fix missing generation or rendering stages. Preserve approved working features, existing code and security constraints. Record prompt/model versions, research records, section counts, cost, latency and fallback status. Never assert live testing from documentation.
4. Run the included starter verifier against the candidate PDF + JSON. Also run it against the rejected old V2 PDF as a negative control. Adapt equivalent semantic and schema assertions into native CI, with real generated fixtures and held-out businesses.
5. Regenerate Harbor Ledger through the actual assessment pipeline; compare the result to the reference and ask the owner to approve or reject it. Then regenerate Northline Goods and Fieldnote, plus at least 30 realistic/held-out scenarios before general release. Do not deploy or activate live billing without approval.

## Required production section contract
Executive overview; business profile and unknowns; readiness separated from evidence completeness; confirmed and discovered opportunities; reasoned vendor/build-vs-buy comparison; specific current and proposed workflow graphs; top opportunity playbooks; scenario cost/value analysis; implementation roadmap with owners and milestones; approval rules and exception recovery; copyable instructions; evidence and methodology. All material external factual claims have dated records; unavailable figures are conditional, not invented. Sections may be shorter if justified; for this profile the reference provides ~3,600 words across 14 planned pages.

## Workflow contract
- Each graph has typed nodes, stable IDs, action, actor/system, data inputs/outputs, status, evidence and directed edges. The compact JSON example stores tuples; adapt to validated objects in production.
- Explicit trigger, terminal state, approval, reject/error paths, and fallback for each material workflow; evidence supports proposed production capabilities. Conditional steps are never presented as enabled. Graph labels are specific to the actual business and opportunity.
- Supplier bills are not sales invoices. In a specialist tool, manual Publish may create the unpaid bill directly; do not claim a QuickBooks draft without verification. Any ambiguous posting outcome requires reconciliation before retry.
- Do not present a discovered hypothesis as a confirmed pain; do not count operational steps as separate business opportunities.
- Do not use the named products or price assumptions universally. Recheck current price, plan, region, entity coverage and terms.

## Review rubric (100 points)
| Dimension | Points | Required evidence |
|---|---:|---|
| Business understanding | 15 | Accurate profile, choices linked to inputs, explicit gaps |
| Opportunity discovery | 15 | Distinct outcomes; hypotheses clearly labeled |
| Evidence and factual accuracy | 20 | Source/claim linkage; checked dates; verified vs unverified |
| Vendor and price analysis | 15 | Credible alternatives; actual unit/plan scope; informed purchase decision |
| Financial modeling | 10 | Correct reproducible math; cost and uncertainty clear |
| Implementation actionability | 15 | Specific workflows, playbooks, owners, testing and fallback |
| Report presentation | 10 | Clear, legible, complete online + PDF parity |
Target 85/100 after independent review. Critical failures override numerical scores: fabricated claims, invalid math, known violations of mandatory constraints, unauthorized posting or data access, missing required material content, misleading fallback/fixtures sold as generated output. This candidate has not been independently scored or customer-validated.

## Test commands
```
python3 verify_golden.py Harbor-Ledger-Golden-Assessment.pdf --json Harbor-Ledger-Golden-Content.json
python3 verify_golden.py /path/to/rejected/harbor-ledger.pdf
```
The first should PASS structural and arithmetic checks; the rejected V2 must FAIL. The checker is deliberately small and reference-specific; it is not a substitute for semantic review, live generation traces, security tests, price refresh, visual QA, or customer validation. Adapt schemas and checks to existing technology. Require independent human/agent review and real product-owner acceptance before calling a version golden. Measure actual generation cost, not this manually authored fixture's cost.
