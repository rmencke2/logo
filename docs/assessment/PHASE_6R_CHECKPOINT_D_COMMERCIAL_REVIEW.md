# Phase 6R Checkpoint D independent commercial review — Harbor Ledger

Date: 20 Dec 2026, Europe/Rome. Reviewer: independent commercial reviewer. This reviewer did not generate this assessment and did not write the code.

Scope: buyer-value review of the newly generated Harbor Ledger Checkpoint D packet, compared with A, B, C, previous D, and the golden reference. Product files were not modified except this review. No assessment was generated. Nothing was deployed, billed, or merged. Profiles were treated as synthetic and were not rewritten. **Owner acceptance is not claimed.**

A model evaluation score is not willingness to pay. The release gate remains 85/100. A score of 73, 77, or 80 is not release approval. Commercial readiness is not declared.

Reviewed checkout: `cursor/phase-6r-senior-advisor-34b4` at `af1116fa08884d0dadebe27dcd343a6a6daf11b5`. Pull request: https://github.com/rmencke2/logo/pull/263.

Customer facts used, without rewriting the profile: Harbor Ledger is a 15-person US accounting firm using QuickBooks Online, Gmail, and Google Drive. One bookkeeper retypes supplier bills and client receipts, about 6 hours a week at $45, about 80 bills a month. No engineer. $200 monthly budget. Human approval required. No automatic ledger post, send, or refund.

## Verdict for the new report

| Question | Answer |
| --- | --- |
| Worth $49? | **No** |
| Buyer ranking versus A/B/C/D | Previous D, then this Checkpoint D packet, then A, then C, then B |
| Beats previous D 80 and A 77 on usefulness? | **No** against previous D. **Yes** against A as a buying comparison; **no** against A as an operating playbook |
| Northline/Fieldnote generalization test justified? | **No** |

The new packet is rejected internal QA. Model score 73 is below 85. Commercial 9/15, financial 10/15, and presentation 3/5 each fail the 70 percent dimension floor. The model evaluation recorded no critical finding. This independent review still finds a material first-product contradiction.

## Worth $49?

**No.**

Pages 1–3 are the first Harbor packet in this set that tells a bookkeeper to keep QuickBooks Online, run a non-production three-document test, compare native capture with AutoEntry and Dext, keep posting with a person, and treat published page prices as references. That is closer to the golden native-first decision than A or previous D.

A buyer who pays $49 still receives a 9-page packet that later names AutoEntry as the recommended candidate, attaches a generic eight-step playbook, prints truncated source excerpts, and leaves unpaid-bill creation untested. The report does not enable implementation, does not close the firm-price questions, and does not meet 85/100. A useful first brief is not a paid implementation assessment.

## Owner questions for the new report

### Relevant opportunities?

Yes, with labels. Supplier-bill retyping is confirmed and named first. Client email, Drive filing, and a monthly completeness checklist are labeled “Hypothesis, not a confirmed customer fact.” Completeness is left unvalued. The JSON opportunity list stores only the three pipeline items; the completeness hypothesis lives in the advisor narrative.

The discovered items still receive workflow diagrams, generic playbooks, and 30-day plan rows. The advisor text says defer secondary pilots until staff confirm a material problem. The appended templates still give those hypotheses an implementation packet.

### What to do first?

Partly. The executive, readiness, roadmap, JSON `strategy.first_action`, and enrichment unresolved item agree: have the bookkeeper run a non-production QuickBooks Online test with one unpaid supplier bill, one sales invoice, and one paid receipt; treat native capture as a baseline, not a preferred vendor; do not buy or connect a tool yet.

The later implementation playbook and canonical recommendations change that first product. They say evaluate AutoEntry, name AutoEntry as the recommended candidate, and allow a conditional AutoEntry pilot after official-page verification. Days 1–7 of the roadmap still start with the native account test. A buyer cannot tell whether this week’s first action is the native test or an AutoEntry evaluation.

### Suitable products?

Partly. Native QuickBooks Online capture, AutoEntry, and Dext are the right shortlist for this stack. The report correctly says retrieved help pages are not proof of Harbor Ledger account behavior, that a captured document becoming an unpaid supplier bill remains a validation procedure, and that Dext’s practice price is unknown. AutoEntry `$13` per month for 50 credits is labeled as a page reference, not a quote for about 80 bills. Dext `$25.21` is labeled as a business example, not a practice quote. The 10-client minimum and missing practice dollar amount are stated.

No product is approved for purchase. Dext is retained as a promising candidate and is absent from `verified_capabilities`. Native capture is compared in the advisor narrative; JSON `designs` still marks `native_ai` as `not_confirmed` and `configure_existing` as `recommended`, while `recommended` is `specialized_app`. CorpusIQ, Zapier, and n8n remain stored alternatives and are not compared in the customer body.

### Costs and benefits?

Partly. Weekly labor `$270` and base monthly capacity `$468` match 6 × `$45` and a 40 percent planning share. The 25/40/55 scenarios are labeled as assumptions. Cash savings are not established. Payback is not established in the narrative. Current spend, setup, and the applicable firm prices stay unknown. The `$200` budget is a planning ceiling.

The commercial-figures table now prints `$468` for supplier bills, which previous D left as Unknown. Recurring break-even `$468` sits above the `$200` budget and is labeled as a comparison. JSON `finance[0].commercial_at_budget` still stores setup `$0` and `payback_months` `0`. Those figures are not printed. Unknown setup is not zero.

The finance note still says the labor pool is conditional because a mandatory constraint blocks the agent path. The buyer’s constraint is human posting and no engineer, not an agent-path block.

### Enables implementation?

No. The advisor playbook is a same-sample test checklist with stop rules. That is a verification assignment. The attached implementation playbook is a generic eight-step sequence. It tells staff to verify `extract_document_data` and `create_unpaid_supplier_bill` on an official product page, even though official pages were already retrieved and the remaining gap is an account test. There is no QuickBooks, AutoEntry, or Dext click-path. The workflow diagrams are deterministic safety graphs: the supplier-bill action reads a bill before the decision asks whether the document is a bill, invoice, or paid expense. The filing playbook still uses a missing-document reminder pattern.

### Reduces consulting need?

Partly. The owner now knows to test native capture, AutoEntry, and Dext on the same three documents, which prices are only references, and what would stop the pilot. The owner still needs a non-production unpaid-bill test, current-plan confirmation, AutoEntry credit sizing, and a written Dext practice quote. The later AutoEntry-first appendix sends the buyer back to official-page verification that the packet already performed.

### Beyond a generic AI conversation?

Yes, in part. The first three pages use this firm’s stack, volume, budget, no-engineer constraint, posting rule, native QuickBooks pages, and labeled fixture prices. That is more specific than a generic “try OCR” answer. The appended templates, capability-id steps, and truncated source dump are generic pipeline output.

### Fabricated facts, unsupported claims, contradictions, or unlabeled hypotheses?

Yes. The labor math is not invented. Hypotheses in the opportunity list are labeled. Official-page claims stay within the retrieved excerpts: QuickBooks documents upload, email capture, extraction, and review; AutoEntry documents purchase-invoice intake, review, and publish; Dext claims review before publishing.

Material contradictions and unlabeled limits:

- Executive and JSON strategy: native capture first is a baseline, not a preferred vendor. Canonical recommendations: “Recommended candidate: AutoEntry.” Implementation playbook: “Evaluate AutoEntry as a conditional candidate.”
- JSON `strategy.first_action` is the native three-document test. JSON `plans[0].steps[2]` is “Evaluate AutoEntry as a conditional candidate.”
- Canonical next action says a conditional AutoEntry pilot is allowed only after an official page verifies the unresolved mandatory capabilities. Official AutoEntry and QuickBooks pages are already in Sources. The unresolved item is account behavior.
- Readiness JSON still stores the leftover blocker “The fetched page describes a developer install, and this team has no engineer.” The customer PDF does not print that sentence. The no-engineer constraint itself is real.
- Completeness is a labeled hypothesis in the advisor opportunities and is absent from JSON `opportunities` and the commercial-figures table.
- `human_approval` remains in the stored unresolved mandatory list even though the profile already requires a person to post.
- JSON `opportunities[0].systems` includes `xero`, which is not in the Harbor stack. The customer body does not recommend Xero.
- JSON `designs[0].candidate_names` stores `[object Object]` four times. That string is not printed.
- Dext `$25.21` is stored as `published_price` on the Dext candidate. The customer narrative correctly says that figure is a business example, not a practice quote. The stored field still looks like a Harbor price.
- Enrichment `preferred_product` is `null`. The customer packet still later names AutoEntry as the recommended candidate.

### Beats previous D 80 and A 77 on usefulness?

**Against previous D 80: no.** Previous D is a 4-page decision brief with one first action: classify a sample, time the bill process, request an AutoEntry demo, treat Dext as second, and do not buy. This packet adds native QuickBooks comparison, a live-run banner, rendered workflow diagrams, and `$468` in the figures table. Those repairs matter. The full 9-page packet then reverses the first product, appends generic playbooks, and dumps truncated excerpts. Previous D remains the more usable buyer brief. Previous D still disagreed with its stored recommendations and printed raw markdown. Neither packet is worth $49.

**Against A 77: yes as a buying comparison, no as an operating playbook.** A named a Dext pilot, printed `$270` and `$468`, and gave a week-by-week Dext sequence with more specific workflow diagrams. A treated unconfirmed email and filing work as opportunity facts, left the Dext firm price unknown, and did not compare AutoEntry or native QuickBooks capture. This packet labels hypotheses, compares three paths, and uses the new QuickBooks pages. A remains stronger as a bookkeeper operating sequence.

## JSON, HTML, and PDF material decisions

HTML and PDF agree with each other. Both print the same executive, the same later AutoEntry recommendation, the same `$468` table, and the same live-rejected banner. PDF text extraction wraps lines; that wrap is presentation, not a different decision.

JSON agrees with HTML and PDF on purchase control, posting control, hypothesis labels, `$270`, `$468`, AutoEntry `$13` as a 50-credit reference, Dext practice price unknown, and status `promising_conditional`. JSON does not agree with itself on the first product.

| Decision | JSON | HTML | PDF |
| --- | --- | --- | --- |
| First action | `strategy.first_action`: native three-document test. `plans[0]`: evaluate AutoEntry | Executive: native test. Playbook: evaluate AutoEntry | Same as HTML |
| Preferred / recommended product | Strategy: native first is not a preferred vendor. Recommendations: AutoEntry first, Dext second | Same split | Same split |
| Status | `promising_conditional` | `promising_conditional` | `promising_conditional` |
| Purchase | Do not buy or connect | Do not buy or connect | Do not buy or connect |
| Monthly capacity | Finance `$468` | Table `$468` | Table `$468` |
| Live provenance | `methodology.model_called` true, `live_validation` true | Banner: live model output rejected | Same banner |
| Completeness hypothesis | Advisor markdown only | Printed in Opportunities | Printed in Opportunities |
| Workflow | Deterministic safety graphs after advisor graph failed validation | SVG diagrams plus “decision → exception: no” | Same diagrams, drawn as stacked boxes |

Previous D stored `conditional_verify`, empty specialist candidates, and “No official page shows a specialist,” while its PDF recommended an AutoEntry demo. This generation stores AutoEntry and Dext in `new_software` and `specialist_candidates`, and HTML/PDF print those names. The remaining disagreement is first product and first action, inside one packet.

## Comparison with A, B, C, previous D, and the golden reference

| Report | Artifact | Model score (not WTP) | Worth $49? |
| --- | --- | ---: | --- |
| A. Previous best | Phase 4B arm B, 16-page PDF | 77, rejected | **No** |
| B. Phase 6 | Phase 6 Harbor, 34-page PDF | 66, rejected | **No** |
| C. Repaired pipeline | Phase 6R C, 26-page PDF | 66, rejected, critical finding | **No** |
| D. Previous senior advisor | Phase 6R D, 4-page PDF | 80, rejected, below 85 | **No** |
| New Checkpoint D | Phase 6R checkpoint D, 9-page PDF | 73, rejected, below 85 | **No** |
| Golden reference | Independently authored 14-page sample | Not a generated score | Reference only |

Buyer ranking on usefulness, not model score: previous D, then this Checkpoint D packet, then A, then C, then B.

Score movement is not buyer proof. Previous D scored 80 and remained unsellable. This packet scored 73, below A’s 77 and previous D’s 80, and still fails 85. The 73 includes failed commercial, financial, and presentation floors.

### A. Previous best 77

Files: `docs/assessments/internal-qa/live/experiment/harbor-ledger-b.pdf` and matching JSON.

A still names a Dext pilot, keeps QuickBooks Online, and keeps posting with the bookkeeper. Opportunity headings still state unconfirmed email and filing work as facts. AutoEntry pages and the `$13` Bronze price appear in sources and are not compared. Native QuickBooks capture is not compared. The Dext firm price stays unknown. A remains a stronger operating playbook than this packet and a weaker buying comparison.

### B. Phase 6 66

Files: `docs/assessments/internal-qa/live/phase-6/harbor-ledger.pdf` and matching JSON.

B names the confirmed bill workload and keeps posting with a person. It selects no product, tells the owner to configure current software while extraction and unpaid-bill creation remain unverified, and prints unrelated source pages. This packet is more useful than B.

### C. Repaired pipeline 66

Files: `docs/assessments/internal-qa/live/phase-6r/harbor-ledger-c.pdf` and matching JSON.

C labels hypotheses and drops unrelated hosts. It still selects no product in the body, withholds AutoEntry and Dext from the recommendation, and gives conflicting configure / do-not-configure instructions. This packet is more useful than C.

### Previous D. Senior advisor 80

Files: `docs/assessments/internal-qa/live/phase-6r/harbor-ledger-d.pdf` and matching JSON.

Previous D remains the strongest coherent buyer brief in this set. It recommended an AutoEntry demo first and did not compare native QuickBooks capture. Its stored recommendations denied specialist evidence. Its banner said the run was not a live model assessment. Its figures table showed Unknown for `$468`. Its PDF printed raw markdown and omitted workflow diagrams. This Checkpoint D packet repairs those renderer and `$468` defects, then introduces a native-first versus AutoEntry-first contradiction that previous D did not have.

### Golden reference

Files: `docs/assessment/golden/`.

The golden sample keeps QuickBooks Online, trials native capture first, and trials AutoEntry or Dext only if the native route cannot handle unpaid bills. It compares published prices, keeps posting with a person, and gives a four-week playbook. This packet’s executive now follows that native-first sequence. The golden sample then stays consistent. This packet does not. The golden prices, including QuickBooks list prices and AutoEntry Gold `$46`, are reference figures from 18 Dec 2026. This review does not treat them as current Harbor quotes. The generator must not copy the golden report.

## Remaining defects

Critical for commercial use:

- The same customer packet gives two first products: native QuickBooks capture as a baseline, then AutoEntry as the recommended candidate.
- Score 73 is below 85. Commercial, financial, and presentation fail the 70 percent floor. No release approval follows.

High:

- JSON `strategy` and `plans` disagree on the first action.
- Canonical next action still asks for official-page verification after official pages were retrieved.
- Implementation remains a generic verification sequence with no click-path.
- HTML/PDF append a second sources section of truncated excerpts, including mid-word cuts and `don&#x27;t`.
- Gmail source title renders as `Write &amp;amp; send email`.

Medium:

- Deterministic workflow graphs and generic playbooks were attached after advisor validation failed. Manifest structure notes record both attachments.
- Filing templates still use reminder-email language.
- Completeness hypothesis is in the advisor narrative and missing from JSON opportunities and the figures table.
- JSON readiness blocker still cites a developer-install page.
- JSON `designs` still recommends `configure_existing` beside `specialized_app`, marks native AI unconfirmed, and stores `[object Object]` candidate names.
- Dext is compared and priced as a business reference, and is absent from `verified_capabilities`.
- `finance.commercial_at_budget` stores setup `$0` and payback `0`.
- Opportunity systems still include `xero`.
- Commercial-figures table wraps heavily in the PDF.
- Page 9 of the PDF is a footer page.

Low:

- Advisor sources omit retrieval dates; the appended sources include them.
- Duplicate “Workflow diagram … shown once” lines.
- Internal capability ids appear in customer playbook steps.
- Stored Dext `$25.21` looks like a Harbor price even though the narrative labels it as a business example.

## What improved relative to previous D

- Native QuickBooks Online pages are in the comparison.
- The banner correctly says the live model output was rejected.
- Markdown emphasis and source links render.
- Workflow diagrams are present.
- The commercial-figures table prints `$468`.
- Stored recommendations now name AutoEntry and Dext.
- Enrichment unresolved items print with validation steps.

Those repairs do not make the packet worth $49, and they do not beat previous D as a coherent buyer brief.

## Northline / Fieldnote generalization

**Not justified.**

The Checkpoint D budget covered one improved Harbor assessment. It did not authorize Northline or Fieldnote regeneration. Harbor still fails 85, scores below previous D, and still cannot keep one first product across JSON, HTML, and PDF. A generalization test now would spend budget on other businesses before Harbor is a coherent decision document. Revisit Northline and Fieldnote only after a Harbor packet keeps native-first or specialist-first as one decision, enables a bookkeeper test without generic appendices, and is independently scored against the unchanged 85 gate.

## What this review does not claim

This review does not claim owner acceptance, publishability, or that any buyer has agreed to pay $49. The HTML and PDF files are marked internal QA and not publishable. `independent` remains false on the model evaluation. `customer_deliverable` is false. Human owner review is still required. No assessment is released. The 85/100 gate is unchanged.

## Commands and artifacts read

- Reviewed commit `af1116fa08884d0dadebe27dcd343a6a6daf11b5` on `cursor/phase-6r-senior-advisor-34b4`.
- Extracted PDF text with `pdftotext -layout` for the new Checkpoint D packet, A, B, C, previous D, and the golden PDF.
- Read matching JSON, HTML, recommendations, evaluation, and manifest for the new packet.
- Read `docs/assessment/phase-6r-harbor-enrichment.json`.
- Read previous commercial reviews, Checkpoint C comparison, quality standards, report contract, workflow standards, and the golden benchmark notes.
- Compared JSON `strategy`, `plans`, `recommendations`, `designs`, `finance`, `workflows`, `advisor_markdown`, and composed `markdown` with the HTML and PDF.
