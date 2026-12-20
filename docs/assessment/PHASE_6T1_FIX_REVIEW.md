# Phase 6T.1 independent fix review

Date: 20 Dec 2026, Europe/Rome. Reviewer: independent fix reviewer. This reviewer did not author the Phase 6T.1 changes and did not edit product files. The only file written for this review is this document.

Scope: material-fix review of the deterministic commercial-decision work on `cursor/phase-6t1-commercial-reliability-2ae6` at `ad71b2d`, including the uncommitted 6T.1 working tree. This review is not a new Harbor playbook score, not a complete-assessment review, and not commercial release approval. No playbook was generated. No paid model was called. Nothing was deployed or billed. The frozen reference remains an evaluation target.

Reviewed checkout: branch `cursor/phase-6t1-commercial-reliability-2ae6`, HEAD `ad71b2d` (`Record the automated Harbor playbook and Phase 6T owner-review stop.`), plus uncommitted 6T.1 files listed in the commands section.

## Verdict

| Question | Answer |
| --- | --- |
| Verdict | **block_generation** |
| Two automatic failures from the 67/100 packet still present in the saved packet? | **Yes. Reproducible.** |
| Those two failures repaired in targeted tests? | **Yes, on the injected-fixture path.** |
| Those two failures repaired on the live Harbor evidence path? | **Gold sizing and Simple Start retrieval now work after fetch. Other canonical commercial defects remain.** |
| Approve one live Harbor generation? | **No.** |
| Commercial release | **Not claimed. Not approved.** |

The targeted tests pass. The saved 67/100 packet still contains both automatic failures. The new calculator, restriction extractor, research catalog, and compose rewrite repair those two defects when the saved Gold excerpt and the official restriction pages are supplied.

A live Harbor collection, run without an advisor call, now fetches the missing restriction pages, sizes 160 two-credit bills to Gold, and writes the Simple Start branches. The same live decision record then holds AutoEntry, Dext, and Hubdoc, treats QuickBooks pricing pages as specialist products, and stores Dext practice pricing as `$7` and QuickBooks pricing as `$1`. The advisor is instructed not to contradict that record. One live Harbor generation should wait until those canonical defects are repaired.

## Commands run

```
git status -sb
git branch --show-current
git log --oneline -15
git rev-parse HEAD
git diff --stat -- services/playbook services/intelligence/match.js scripts/test-playbook-commercial.js scripts/test-playbook.js
git diff -- services/intelligence/match.js services/playbook/advisor.js services/playbook/compose.js services/playbook/generate.js services/playbook/render.js services/playbook/research.js services/playbook/toolkit.js services/playbook/validate.js scripts/verify-native.sh
node scripts/test-playbook-commercial.js
node scripts/test-playbook.js
```

Both test commands exited 0:

```
playbook commercial tests ok
playbook tests ok
```

Independent probes, without a model call:

- Parsed the saved 6T AutoEntry excerpt and the stored Harbor 700-character excerpt.
- Rebuilt the decision record from the saved 6T ledger, from stored Harbor pages, from injected restriction fixtures, and from live `collectEvidence` for Harbor supplier bills.
- Ran `requiredPages` for Harbor supplier bills and Northline order-status.
- Fetched the official AutoEntry, Dext, Hubdoc, and QuickBooks pages with `fetchDocumentation`.
- Recomposed the saved 67/100 JSON against a live Harbor decision record and rendered markdown. This reused the saved advisor JSON. It did not call a model.

`collectEvidence` for Harbor supplier bills fetched 24 pages and recorded no retrieval failures.

## Saved 67/100 packet: two automatic failures

The saved packet remains the rejected 67/100 artifact.

1. AutoEntry applicability still says 80 two-credit bills use 160 credits, “above both shown US tiers,” and asks for a written quote if the required tier is unpublished. The same packet lists US Dollar Gold `$46` / 200. The saved AutoEntry excerpt contains Gold. `parseCreditPlans` now reads Bronze `$13` / 50, Silver `$24` / 100, Gold `$46` / 200, Platinum `$103` / 500, and Diamond `$298` / 1,500 from that excerpt.
2. The Simple Start branch still says the supplied excerpts do not establish a Simple Start exclusion. The saved ledger still lacks `help.autoentry.com/.../1635807-...` and `help.dext.com/.../377056-...`. `extractRestrictions` on the saved ledger finds no Simple Start restriction.

Those two failures are reproducible from the saved files. They are historical packet defects. They are the defects the 6T.1 work is required to repair before another live generation.

## Targeted-test repair of the two automatic failures

`node scripts/test-playbook-commercial.js` now checks both defects.

- The saved AutoEntry excerpt is required, Gold is required in that excerpt, and the saved commercial JSON is required to contain `above both shown US tiers`.
- The saved ledger is required to lack the AutoEntry versions page and the Dext Publish to Bill page.
- `selectLowestEligibleTier` on the published USD table selects Gold for 160 credits.
- Restriction fixtures extract AutoEntry and Dext Simple Start blocks.
- Harbor `requiredPages` requests the AutoEntry versions page, the Dext Publish to Bill page, and the Hubdoc QuickBooks page.
- Compose of the saved 67/100 JSON, after those restriction pages are injected, must not keep the Gold contradiction or the Simple Start denial. Markdown must contain `Gold is the lowest published tier that covers 160 credits` and `Simple Start`.

Those assertions passed. The two automatic failures are now reproducible from the saved packet and repaired on that targeted path.

The targeted path is not the live path. The commercial test injects short restriction excerpts and uses the saved 8,000-character AutoEntry excerpt. It does not run `collectEvidence`. It does not assert live ranking, live Dext or QuickBooks price parsing, or that Northline stays isolated when evidence is fetched.

## Check results

### 1. Saved 160-credit contradiction

**Targeted repair: yes. Live Harbor fetch: Gold sizing now works. Stored-only excerpts still cannot size Gold.**

`commercialPlans.js` parses USD credit rows and selects the lowest published tier that covers calculated consumption. From the saved 6T excerpt, 80 header-only bills select Silver and 80 two-credit bills select Gold. `explainTier` writes that Gold is the lowest published tier that covers 160 credits.

Live Harbor `collectEvidence` refreshed `https://www.autoentry.com/pricing`. The fetched text contained Gold at character 5,878, inside the 20,000-character fetch cap. The live decision record selected Gold for 160 credits. Compose rewrote the saved applicability sentence from “above both shown US tiers” to “covered by the calculated published tier” and appended the canonical Gold narrative. Validation did not report a tier contradiction.

Stored Harbor research is not sufficient by itself. `storedPages` still holds a 700-character AutoEntry excerpt that parses only Bronze. A decision record built from stored pages without refresh says no published tier covers 160 credits and that a written quote is required. Live generation refreshes pages by default, so this stored-only failure is a fetch-failure risk rather than the default live path. `scripts/test-playbook.js` still generates from stored pages with `fetch: false` and does not assert tier sizing.

### 2. Simple Start restriction previously lost

**Targeted repair: yes. Live Harbor fetch: the official pages are now requested, retrieved, and extracted.**

The previous packet never retrieved the AutoEntry versions page or the Dext Publish to Bill help page. `researchCatalog.js` now requires both pages for Harbor supplier bills. Live Harbor collection fetched both URLs with HTTP 200.

Live AutoEntry text says AutoEntry cannot publish invoices to Simple Start unless they are marked paid and published as an expense. Live Dext text says Bill is unavailable on Simple Start and that Simple Start publishing is limited to Cash, Check, or Credit card. `extractRestrictions` matched both live pages. Compose prepended Simple Start branches and removed the saved denial sentence. The configuration checklist now lists both Simple Start restrictions.

If those fetches fail, required pages remain in the evidence list without restriction text, `extractRestrictions` finds nothing, and validation does not require a Simple Start branch. The targeted tests do not cover that fetch-failure path.

### 3. Calculator generality

**The credit calculator is generic. It is not a Harbor-specific subscription recommendation.**

`parseCreditPlans`, `creditsRequired`, `selectLowestEligibleTier`, and `creditScenarios` operate on parsed plan rows and a document count. The commercial test sizes a non-AutoEntry Starter/Team table to Team for 45 credits and asserts the result is not Gold. Harbor volume is read from the profile workflow. Line-item need stays unknown, and both consumption cases are calculated.

The surrounding commercial parser is not equally generic. `parseSeatOrDocumentPlans` takes the first `$` amount on a pricing page. Live Harbor collection stored Dext partner pricing as `$7` with a 10-client minimum, and QuickBooks pricing as `$1`. Those figures are add-on or unlabeled page amounts, not the applicable plan prices.

### 4. Positive capability evidence versus a documented restriction

**On the playbook decision path, a retrieved Simple Start restriction is retained. Positive page mentions no longer erase it. Residual gaps remain.**

`capabilityTrace` keeps conflicting Simple Start evidence. With Harbor’s plan unknown, unpaid-bill publish is `conditional_unknown_plan`, not confirmed incompatible. With customer plan `Simple Start`, it is `confirmed_incompatible`. Compose writes the restriction branches even if the saved advisor JSON denied the exclusion.

`applyRestrictionsToMatch` is tested and unused by `generate.js` and `match.js`. `match.js` now treats a verified limitation containing `cannot` as incompatible for the whole capability, without regard to an unknown customer plan. Current intelligence records used for Harbor do not include AutoEntry or Dext limitation claims, so that match change did not mark those specialists incompatible in the current Harbor packet. The playbook path depends on retrieved restriction pages, not on that unused helper.

A different override now runs in the other direction. Optional auto-publish language is treated as a product-level hold. That ranking change is recorded under blocking findings.

### 5. Northline order-status research

**Empty Northline order-status research does not pull AutoEntry, Dext, or Hubdoc pages.**

`requiredPages(northline, 'order-status', [])` returned no catalog pages. `collectEvidence` for Northline with fetch disabled returned no pages and no required URLs. The accounting-capture catalog expansion is limited to `supplier-bills` plus a QuickBooks stack.

If Northline evidence already contained an AutoEntry host, `relevantProducts` would add AutoEntry pages because `inEvidence` is independent of opportunity. That path was not the empty order-status case, and Northline stored pages are empty because stored Harbor research is loaded only for `harbor-ledger`.

### 6. Canonical decision record in compose, render, and toolkit

**Partial.**

`generate.js` now builds the decision record before the advisor, passes it into advisor input, and gives it to compose and validate. Compose stores `commercial_decision_record`, writes `canonical_narrative`, overwrites `applicability` with the calculated tier explanations, rewrites two known contradiction phrases, injects Simple Start branches, and copies the documented QuickBooks path. Markdown appends `canonical_narrative` and the documented path. The toolkit checklist reads documented restrictions and the documented path. Demo question 5 includes the first three canonical narrative lines.

JSON narrative, markdown, and toolkit do not yet use one canonical commercial section. Render still prefers an authored `commercial_information.products` array when it exists. In the saved-packet repair simulation, markdown section 6 still printed the authored AutoEntry, Dext, and QuickBooks objects, including schema-like keys, and then appended the canonical narrative. Ranked options were written into JSON and were not the markdown commercial list. Toolkit checklist steps from the saved packet were still JSON dumps. Strategy text is not overwritten from ranked options.

A live advisor that writes a `products` array can therefore still publish authored commercial objects beside the canonical narrative. Validation catches the old Gold and Simple Start phrases. It does not require markdown to use ranked options, and it does not reject a `$7` Dext practice amount.

### 7. Frozen reference as authoring content

**No production import of the frozen reference playbook was found.**

`services/playbook/*.js` does not read `docs/assessment/reference/harbor-supplier-bill-v1` or `Harbor-Ledger-Supplier-Bill-Playbook`. The advisor prompt says not to copy a reference playbook. The commercial test checks `decisionRecord.js`, `commercialPlans.js`, and `researchCatalog.js`. `scripts/test-playbook.js` checks `generate.js`, `advisor.js`, and `research.js`. `render.js` mentions `docs/assessment/phase-6s` only as a customer-markdown path check.

The commercial test composes the saved 6T automated JSON as `authored`. That is a regression fixture, not the frozen reference.

### 8. Remaining material defects

Live Harbor collection now repairs the two original automatic failures and also recovers the native click path: `All apps → Expenses & Bills → Bills`, then upload and review. Finance in the targeted repair remained `$270` weekly labor and `$280.80` base recoverable capacity. Purchase stayed unauthorized.

The live decision record is still not safe to give to one Harbor generation.

## Blocking findings

1. **Live Harbor ranking holds every specialist.** After live collection, AutoEntry, Dext, and Hubdoc were all `held_later` because `automatic-publish` matched AutoEntry’s optional auto-publish setting, Dext’s Auto-publish feature and help text, and Hubdoc’s automatic-publish language. The advisor is told not to contradict ranked product options. A live packet can hold AutoEntry and Dext even though those pages also document review before publish, or it can keep a specialist sequence that disagrees with the canonical rank. Hubdoc’s automatic-publish hold is a documented later comparison. Holding AutoEntry and Dext for an optional setting is a different claim.

2. **Canonical commercial parsing stores the wrong first dollar amount.** Live Dext partner pricing was stored as a `$7` per-client plan. The same page’s first `$` amounts are add-on prices. The saved 67/100 packet already labeled `$7/client` as an add-on and required a written practice quote. Live QuickBooks pricing was stored as `$1`. The first `$` amounts on that fetch were `$1` and `$0`, ahead of Simple Start `$38`. Those parsed amounts enter `calculated_commercial_scenarios.other_products`. An advisor told to use the decision record can present them as published plan prices.

3. **QuickBooks pricing pages become ranked specialist products.** Live ranking included `Plans & Pricing` and `QuickBooks Online pricing evidence` as `quote_specialist` options, with the reason that a written quote is required. Those names come from page titles, not from products Harbor would evaluate after native capture. The incumbent QuickBooks option is already present. Duplicate pricing-page products are not a usable specialist order.

These three defects are in the canonical record that live generation now builds before the advisor runs. They are material for one Harbor generation. They are not covered by the passing targeted tests.

## Non-blocking residual defects

- Stored Harbor excerpts remain 700 characters. Gold sizing and Simple Start recovery depend on a successful refresh.
- Compose rewrites only two known contradiction phrases. A differently worded live contradiction can survive beside the canonical narrative.
- Render still prints authored commercial objects and schema-like keys when `products` is an array.
- Toolkit checklist steps from the saved packet still dump JSON. Demo questions remain partly generic.
- `parseCreditPlans` also captured live Sapphire `$469` / 2,500. That row is on the fetched AutoEntry page. It does not change the 160-credit Gold selection.
- Follow-up retrieval still stored community, experts, Desktop pay-bills, and inventory-bill pages.
- `capabilityState` can mark a product incompatible from a Simple Start `cannot` limitation even when the customer plan is unknown. Current Harbor intelligence records did not trigger that for AutoEntry or Dext.
- Targeted tests inject restriction fixtures and do not run live `collectEvidence`.

Account tests, a supervised pilot, a Dext practice quote, a conditional recommendation, and unknown cash savings remain expected. They are not the reason for this block.

## What this review does not claim

This review does not assign a new playbook quality score. It does not claim owner acceptance, commercial readiness, or willingness to pay. It does not claim that native QuickBooks capture, AutoEntry, Dext, or Hubdoc will work in a Harbor account. It does not treat the frozen 84/100 reference as authoring content. It does not authorize deployment, live billing, or a complete-assessment release. No playbook was generated for this review.

## Independence

Independent review was performed by this reviewer. Product files were not modified. The frozen reference was not used as authoring input. Human expert review is still required after any later generation.
