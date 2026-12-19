# Phase 6R independent commercial review — Harbor Ledger

Date: 19 Dec 2026, Europe/Rome. Reviewer: independent commercial reviewer. This reviewer did not generate these assessments.

Scope: buyer-value review of four Harbor Ledger deliverables. Product files were not modified. No commit, push, regeneration, deployment, or billing change was made. Profiles were treated as synthetic and were not rewritten. **Owner acceptance is not claimed.**

A model evaluation score is not willingness to pay. The release gate remains 85/100. A score of 80 is not release approval.

Reviewed checkout: `cursor/phase-6r-quality-recovery-34b4` at `7ef7c279f5dcdeae9c7320d09e964431310ad2af`. The C and D PDFs were present.

Customer facts used, without rewriting the profile: Harbor Ledger is a 15-person US accounting firm using QuickBooks Online, Gmail, and Google Drive. One bookkeeper retypes supplier bills and client receipts, about 6 hours a week at $45, about 80 bills a month. No engineer. $200 monthly budget. Human approval required. No automatic ledger post, send, or refund.

## Worth $49?

| Report | Artifact | Model score (not WTP) | Worth $49? |
| --- | --- | ---: | --- |
| A. Previous best | Phase 4B arm B, 16-page PDF | 77, rejected | **No** |
| B. Rejected Phase 6 | Phase 6 Harbor, 34-page PDF | 66, rejected | **No** |
| C. Repaired pipeline on frozen fixture | Phase 6R C, 26-page PDF | 66, rejected, critical finding | **No** |
| D. Senior-advisor architecture | Phase 6R D, 4-page PDF | 80, rejected, below 85 | **No** |

None of the four reports is worth $49. D is the strongest report for owner review. It is still a rejected internal QA artifact, not a paid implementation assessment, and 80/100 is not release approval.

## A. Previous best 77-point assessment

Files: `docs/assessments/internal-qa/live/experiment/harbor-ledger-b.pdf`, matching JSON, and `docs/assessment/PHASE_4B_INTELLIGENCE_EXPERIMENT.md`.

Model score 77 is below 85. Dimensions: business 13, commercial 9, financial 11, workflow 14, technology 7, roadmap 9, evidence 7, presentation 3, risk 4. No model critical finding. Outcome: rejected.

### Owner questions

- **Worth $49?** No. The report names a Dext pilot, keeps QuickBooks Online, and keeps posting with the bookkeeper. It still leaves the accounting-firm price unknown, states unconfirmed email and filing work as opportunity facts, and does not compare AutoEntry even though those pages are in the sources. A buyer would still need a consultant or vendor call before spending money.
- **Relevant opportunities?** Partly. Supplier-bill retyping is the confirmed problem and is named first. Client email and document filing are plausible, but the opportunity headings state them as established problems: “Staff write similar status emails from the books” and “Source files sit in Drive or email and take time to find.” Business context later labels those items as assumptions.
- **What to do first?** Partly. Page 1 says prepare a controlled Dext pilot this week, retain QuickBooks Online, and require approval of every posting. The roadmap then gives equal 30-day weight to email and filing.
- **Suitable products?** Partly. Dext is selected as a specialist pilot. AutoEntry pages and the `$13` Bronze price appear in sources and are not compared in the recommendation. QuickBooks native capture is not compared. The Dext firm price is unknown. The `$25.21` business-plan figure is correctly not treated as the firm price.
- **Costs and benefits?** Partly. Weekly labor `$270` and base monthly capacity `$468` match 6 × `$45` and a 40% planning share. Cash savings are not established. Current spend, setup, and the applicable Dext price stay unknown. Recurring break-even `$468` sits above the `$200` budget and is labeled as a comparison, not a purchasing limit.
- **Enables implementation?** Partly. A bookkeeper can run a Dext draft-and-review pilot with exception cases and a 30-day keep-or-stop test. There is no verified QuickBooks unpaid-bill click-path, and automatic publishing is assumed disable-able rather than demonstrated.
- **Reduces consulting need?** Partly. The owner still has to confirm the firm plan, client allowances, posting control, and whether Dext creates the right unpaid bill.
- **Beyond a generic AI conversation?** Yes, in part. Separating unpaid bills from sales invoices and paid receipts, holding posting with a person, labeling capacity separately from cash, and naming Dext are useful. The rest still includes catalog dumps and unconfirmed opportunity headings.
- **Fabricated facts, unsupported claims, contradictions, or unlabeled hypotheses?** Yes. Opportunity headings state unconfirmed email and filing work as facts. Dext is recommended from an integration page without proof that a bookkeeper’s approval creates an unpaid QuickBooks Online bill. Sources include MCP catalog pages that are not the workflow evidence.
- **Beats the previous 77-point assessment on usefulness?** This is the 77-point baseline.

### Presentation notes

The PDF is 16 pages. Workflow diagrams exist and then repeat as a sentence. Page 2 is a long missing-information list. Sources occupy the back pages. The commercial-figures table wraps heavily.

## B. Rejected 66-point Phase 6 assessment

Files: `docs/assessments/internal-qa/live/phase-6/harbor-ledger.pdf`, matching JSON, `docs/assessment/PHASE_6_COMMERCIAL_REVIEW.md`, and `docs/assessment/PHASE_6_RESULTS.md`.

Model score 66 is below 85. Dimensions: business 12, commercial 8, financial 10, workflow 12, technology 7, roadmap 7, evidence 4, presentation 2, risk 4. The model evaluation recorded no critical finding. The earlier independent commercial review still found critical issues. Outcome: rejected.

### Owner questions

- **Worth $49?** No. The report names the confirmed bill workload and keeps posting with a person. It selects no product, tells the owner to configure current software while extraction and unpaid-bill creation remain unverified, and prints unrelated source pages. A buyer would not pay $49 for a 34-page packet that returns the research work to the firm.
- **Relevant opportunities?** Partly. Supplier-bill retyping is named first. Client email and document filing are stated as established. A second supplier-bill draft queue repeats the first opportunity.
- **What to do first?** Partly. The overview says start a 30-day bill pilot, keep drafts outside the ledger, post only approved bills, and buy nothing this week. Later sections give equal recommendation weight to email, filing, and the duplicate bill queue.
- **Suitable products?** No. No new product is selected. Receipt Extraction is correctly flagged as not public. AutoEntry and Dext are not used. The next action is “configure the current software.”
- **Costs and benefits?** Partly. Weekly labor `$270` and base monthly capacity `$468` match the profile math. Cash savings are not established. Current spend, incremental software, and setup stay unknown.
- **Enables implementation?** Partly. A bookkeeper can run a manual Drive review queue. There is no verified extraction setting or QuickBooks click-path. Later steps say the bookkeeper records fields by hand because extraction is unverified.
- **Reduces consulting need?** No. The owner still has to find out whether any tool can extract US supplier bills and how to configure it.
- **Beyond a generic AI conversation?** Partly. Separating bill types and holding posting with a person are useful. The rest is keep-current-tools advice plus a source dump.
- **Fabricated facts, unsupported claims, contradictions, or unlabeled hypotheses?** Yes. “Staff write similar status emails from the books” is not a profile fact. Sources include `invoice-generator.com`, `invoicehome.com`, `win-rar.com`, CNN Politics, and Yahoo Search. The report recommends configuring current software while mandatory capabilities remain gaps.
- **Beats the previous 77-point assessment on usefulness?** No. It is longer, selects no specialist, and is less usable than A.

## C. Repaired existing pipeline on the frozen Phase 4B fixture

Files: `docs/assessments/internal-qa/live/phase-6r/harbor-ledger-c.pdf` and matching JSON, evaluation, recommendations, and manifest.

Model score 66 is below 85. Dimensions: business 13, commercial 8, financial 11, workflow 12, technology 7, roadmap 6, evidence 4, presentation 1, risk 4. Model critical finding: conflicting instructions for the same supplier-bill pilot. Manifest outcome: rejected. Cost `$0.2633`. Latency 124797 ms. Fixture research, 11 pages. Quality failures recorded: `unconfirmed_as_fact` twice.

The repaired pipeline used the same official AutoEntry, Dext, Gmail, and Drive fixture as A. The customer-facing body never names AutoEntry or Dext. Those pages and the `$13` and `$25.21` prices appear only in Sources. The manifest dropped both specialists because the pages do not establish unpaid-bill creation with posting left to the bookkeeper.

### Owner questions

- **Worth $49?** No. The repairs removed the Phase 6 unrelated hosts and labeled discovered work as hypotheses. The owner still receives no product choice, a 26-page packet, repeated “do not configure” boilerplate, and a leftover instruction to configure current software. That is less useful than A.
- **Relevant opportunities?** Partly. Supplier bills are confirmed and named first. Email, filing, a duplicate bill-draft pilot, recurring email, and a monthly completeness check expand the list. The extra items are labeled as hypotheses or as the same bill workload, then still receive recommendations, workflows, and 30-day roadmap rows.
- **What to do first?** Partly. The overview says keep QuickBooks Online, baseline bill-entry time, start a staff-prepared draft pilot outside the ledger, and do not configure software yet. The recommendations and customer actions then tell staff to configure current software for the duplicate bill-draft item.
- **Suitable products?** No. No specialist is selected. Receipt Extraction is correctly marked not public. AutoEntry and Dext evidence is unused in the decision. The stored supplier-bill path is `conditional_verify`, with mandatory gaps `extract_document_data` and `create_unpaid_supplier_bill`.
- **Costs and benefits?** Partly. Weekly labor `$270` and base monthly capacity `$468` match the profile. Cash savings are not established. Software and setup stay unknown. The published AutoEntry and Dext page prices are in Sources and are not used in the buying comparison.
- **Enables implementation?** No. The playbook tells the practice lead to check official product documentation. The bookkeeper keeps typing bills by hand. That is a verification assignment, not an implementation path.
- **Reduces consulting need?** No. The report returns the product-research job to the firm.
- **Beyond a generic AI conversation?** Partly. Hypothesis labels, posting controls, and the labor math are better than a generic chat. The unused specialist pages and repeated capability-gap sentences are not a buying decision.
- **Fabricated facts, unsupported claims, contradictions, or unlabeled hypotheses?** Yes. The executive overview and technology narrative say keep drafts outside the ledger and change no settings. The duplicate opportunity “Prepare supplier bill drafts for bookkeeper review” stores path `configure_existing` and prints “Next action: configure the current software.” The report does not verify a QuickBooks Online draft mode that preserves manual posting. Filing steps reuse a missing-document reminder pattern. Sources still dump MCP catalog pages. Discovered titles in the PDF are labeled; the remaining commercial defect is the configure-current-software contradiction and the unused official specialist pages.
- **Beats the previous 77-point assessment on usefulness?** No. C is safer on evidence filtering and hypothesis labels, and weaker as a buying document. A named a specialist pilot. C tells the owner to go verify capabilities that the fixture already documented as capture-and-review evidence.

### Critical findings

- The report gives conflicting instructions for the same supplier-bill work: do not configure software, then configure the current software.
- Official AutoEntry and Dext pages are fetched and priced in Sources, then omitted from the recommendation. The owner is told that no official page shows a specialist performing the workflow.
- A duplicate supplier-bill opportunity is financed and roadmapped beside the confirmed bill opportunity.

## D. Simplified senior-advisor architecture on the same fixture

Files: `docs/assessments/internal-qa/live/phase-6r/harbor-ledger-d.pdf` and matching JSON, evaluation, recommendations, and manifest.

Model score 80 is below 85. Dimensions: business 14, commercial 11, financial 12, workflow 12, technology 7, roadmap 8, evidence 7, presentation 5, risk 4. Model evaluation recorded no critical finding. The only recorded failure is `total 80 is below 85`. Manifest outcome: rejected. Cost `$0.1835`. Latency 137840 ms. One repair call. Structure note: deterministic workflow safety structure attached after the advisor graph failed validation.

The customer PDF is the deliverable a buyer would read. The stored JSON, recommendations, and renderer do not match that PDF.

### Owner questions

- **Worth $49?** No. The 4-page PDF is the first Harbor report in this set that a bookkeeper can use as a this-week decision brief: baseline the bills, request an AutoEntry demo without live ledger access, treat Dext as second, do not buy yet, keep posting with a person, and compare labeled page prices with the `$200` budget. It still does not enable implementation, omits a workflow diagram, renders the finance table as broken markdown, shows Unknown for gross monthly productivity in the commercial-figures table while the narrative states `$468`, and stores a different recommendation than the PDF prints. A useful brief is not a `$49` implementation assessment, and 80 is not release approval.
- **Relevant opportunities?** Yes, with labels. Supplier bills are confirmed. Email, filing, and a monthly completeness check are labeled “Hypothesis, not a confirmed customer fact.” Completeness is correctly left unvalued.
- **What to do first?** Yes. Separate a redacted sample into unpaid supplier bills, sales invoices, and paid expenses, time the current bill process, then request an AutoEntry demo without live ledger access. Do not purchase or connect a tool yet.
- **Suitable products?** Partly. AutoEntry is first and Dext is second, with the correct caveat that capture-and-review pages are not proof of unpaid QuickBooks Online bill creation. QuickBooks native capture is still not compared, because the fixture has no QuickBooks capability page. No product is approved for purchase.
- **Costs and benefits?** Partly. Weekly labor `$270` and the 25/40/55 capacity scenarios match the profile. Cash savings are not claimed. AutoEntry `$13` per month for 50 credits is labeled as a reference, not a quote for about 80 bills. Dext `$25.21` per month / `$302.50` billed annually is labeled as a business reference, not a practice quote. The practice page’s 10-client minimum and missing price are stated. The commercial-figures table then shows gross monthly productivity as Unknown, which contradicts the `$468` narrative and the finance JSON.
- **Enables implementation?** No. The PDF playbook is a review checklist. The JSON plan has a usable 30-day demo sequence, but the PDF roadmap compresses that into one paragraph. There is no AutoEntry or QuickBooks click-path, and no workflow diagram.
- **Reduces consulting need?** Partly. The owner knows which two products to demo, which prices are only references, and what would stop the pilot. The owner still needs a vendor demo and a non-production unpaid-bill test.
- **Beyond a generic AI conversation?** Yes. The PDF uses this firm’s stack, volume, budget, no-engineer constraint, posting rule, and fixture prices. That is more specific than a generic “try OCR” answer.
- **Fabricated facts, unsupported claims, contradictions, or unlabeled hypotheses?** Yes, mainly contradictions and unlabeled limits. The PDF does not invent the `$270` or `$468` math, and it labels hypotheses. It does claim AutoEntry help pages document purchase-invoice intake, review, and download; that matches the fixture excerpts. Contradictions: the PDF recommends an AutoEntry demo; `harbor-ledger-d-recommendations.json` stores path `conditional_verify`, empty specialist candidates, and “No official page shows a specialist product performing this workflow.” The JSON readiness blocker still says a fetched page describes a developer install. The PDF banner says “Not a live model assessment,” although the manifest records live senior-advisor, repair, and evaluator calls. Markdown tables, bold markers, and source links are printed as raw markdown. The commercial-figures table omits the `$468` capacity figure that A and C printed.
- **Beats the previous 77-point assessment on usefulness?** Yes, on buyer usefulness of the PDF decision brief. D is clearer about first action, product comparison, labeled prices, hypothesis control, and stop conditions. A remains stronger as an operating playbook: it has workflow diagrams and a week-by-week Dext pilot. D does not beat A on implementation completeness, and 80 does not beat the 85 gate.

### Critical findings

- Customer PDF and stored recommendations disagree. The PDF says test AutoEntry first. The recommendations file says no specialist page supports the workflow.
- The commercial-figures table shows Unknown gross monthly productivity for supplier bills, while the financial narrative and finance JSON state `$468`.
- The rendered report drops workflow diagrams, prints raw markdown, and labels a live model run as “Not a live model assessment.”
- Score 80 is below the 85 release gate. No release approval follows from this review.

## Comparison of the four reports

| Question | A, 77 | B, 66 | C, 66 | D, 80 |
| --- | --- | --- | --- | --- |
| Worth $49? | No | No | No | No |
| First action usable this week? | Partly: start a Dext pilot | Partly: manual bill queue, buy nothing | Weak: baseline, then verify pages yourself | Yes: classify, time, AutoEntry demo, do not buy |
| Product named? | Dext | None | None in the body | AutoEntry, then Dext |
| Prices used in the decision? | Firm price unknown | No | Prices only in Sources | Reference prices labeled, not quotes |
| Hypotheses labeled? | No, headings state them as facts | No | Yes | Yes |
| Unrelated sources? | MCP catalog dump | WinRAR, invoice generators, CNN, Yahoo | MCP catalog dump | Fixture URLs only |
| Implementation path? | Dext draft pilot, incomplete | Manual Drive queue | Manual typing plus a research assignment | Demo and stop rules, no click-path |
| Beats A on usefulness? | Baseline | No | No | Yes as a decision brief; no as a full playbook |

Buyer ranking on usefulness, not model score: D, then A, then C, then B.

C matching B’s 66 does not mean C equals B commercially. C is cleaner than B on sources and hypothesis labels. C is still worse than A because it withholds the specialist comparison A used. D’s 80 is closer to a buyer brief than A’s 77, and it still misses 85.

## Architectural contributors and constraints

### Contributors to commercial quality

- **Official fixture pages.** A, C, and D had AutoEntry, Dext, Gmail, and Drive excerpts. B’s live research produced dictionary-like and unrelated hosts. Research quality still decides whether a buyer sees a real product.
- **A senior-advisor pass that is allowed to write the customer decision.** D used one commercial authoring call, then one repair. The PDF names a first action, two candidates, labeled prices, and a stop rule. That is the main reason D is more useful than C.
- **Hypothesis labels and official-host filtering.** C and D no longer print WinRAR, CNN, or Yahoo, and they label discovered email and filing work. That removes a Phase 6 trust failure.
- **Keeping posting, sending, and refunds with a person.** All four reports respect the no-engineer and human-approval constraints at the narrative level.
- **Deterministic labor math.** `$270` and `$468` remain reproducible. D’s narrative keeps capacity separate from cash.

### Constraints on commercial quality

- **Canonical match constraints still refuse a specialist unless unpaid-bill creation and the posting boundary are fully verified.** C had the same AutoEntry and Dext pages as A and D, then told the owner that no official specialist page existed. The repair closed the Phase 6 “configure current software while gaps remain” defect on the confirmed bill item, and left the buyer with no product.
- **The current pipeline still composes a long multi-stage report.** C repeats capability-gap sentences, adds a duplicate bill-draft opportunity, leaks `configure_existing` on that duplicate, and dumps MCP catalog sources. Presentation scored 1/5.
- **D’s customer markdown is not the stored recommendation record.** `applyAdvisorOutput` re-ran `reconcileRecommendation` and `applyMatchConstraints`, so the JSON path stayed `conditional_verify` while the PDF recommended AutoEntry. A buyer packet and an internal record that disagree are not commercially releasable.
- **D’s renderer treated the live advisor markdown as a mock page.** The banner says “Not a live model assessment.” Markdown tables and links were not rendered. Workflow diagrams were not drawn. The commercial-figures table used Unknown for the `$468` capacity figure.
- **Advisor workflow validation failed, and a generic safety graph was attached.** The PDF workflow is a short paragraph. The JSON graphs for email and filing are generic “Harbor Ledger starts client-email-draft” structures. That keeps a safety invariant and removes the operating diagram A provided.
- **The frozen fixture still has no QuickBooks Online capability page.** None of the four reports can compare native capture with AutoEntry or Dext. The golden quality reference still wants that comparison.
- **Score movement is not buyer proof.** D’s 80 is the highest model score in this set and still fails 85. C’s 66 equals B’s 66 and is a different, still unsellable report. A’s 77 remains rejected.

## What this review does not claim

This review does not claim owner acceptance, publishability, or that any buyer has agreed to pay $49. The HTML and PDF files are marked internal QA and not publishable. `independent` remains false on the model evaluations. Human owner review is still required. No assessment is released.

## Commands and artifacts read

- Fetched `origin/cursor/phase-6r-quality-recovery-34b4` and reviewed commit `7ef7c279`.
- Extracted PDF text with `pdftotext -layout` for A, B, C, and D.
- Read the matching JSON, evaluation, recommendations, and manifests, plus the Phase 4B, Phase 6, and Phase 6R assessment notes named in the request.
