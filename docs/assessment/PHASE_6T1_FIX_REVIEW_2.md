# Phase 6T.1 independent fix review 2

Date: 20 Dec 2026, Europe/Rome. Reviewer: independent fix reviewer. This reviewer did not author the Phase 6T.1 changes and did not edit product files. The only repository file written for this review is this document.

Scope: second material-fix review of the deterministic commercial-decision work on `cursor/phase-6t1-commercial-reliability-2ae6` at `60f9991`, including the uncommitted 6T.1 working tree after the first independent review. This review is not a new Harbor playbook score, not a complete-assessment review, and not commercial release approval. No playbook was generated. No paid model was called. Nothing was deployed or billed. The frozen reference remains an evaluation target.

Reviewed checkout: branch `cursor/phase-6t1-commercial-reliability-2ae6`, HEAD `60f9991` (`Record the independent Phase 6T.1 commercial-reliability fix review.`), plus uncommitted 6T.1 files listed in the commands section.

The first independent review, `docs/assessment/PHASE_6T1_FIX_REVIEW.md`, blocked generation for three live canonical-record defects:

1. Live ranking held AutoEntry, Dext, and Hubdoc because optional auto-publish language was treated as a product hold.
2. First-dollar parsing stored Dext practice pricing as `$7` and QuickBooks pricing as `$1`.
3. QuickBooks pricing pages were ranked as specialist products.

The author then changed compatibility matching, commercial plan parsing, decision-record ranking, and commercial rendering.

## Verdict

| Question | Answer |
| --- | --- |
| Verdict | **approve_for_one_generation** |
| Finding 1 repaired on the live Harbor path? | **Yes.** AutoEntry and Dext are no longer held. Hubdoc remains `held_later` for documented automatic publish. |
| Finding 2 repaired on the live Harbor path? | **Yes.** Dext practice core price is unpublished. QuickBooks named plans are `$38` / `$85` / `$140` / `$340`. |
| Finding 3 repaired on the live Harbor path? | **Yes.** Ranked options are QuickBooks Online, AutoEntry, Dext, Hubdoc, and the manual fallback. |
| Approve one live Harbor generation? | **Yes.** |
| Commercial release | **Not claimed. Not approved.** |

The targeted tests pass. A live Harbor collection, run without an advisor call, fetched 24 pages with no retrieval failures, sized 160 two-credit bills to Gold, extracted the Simple Start restrictions, and ranked AutoEntry and Dext as conditional specialists. The same live record no longer stores Dext practice as `$7` or QuickBooks as `$1`, and it no longer ranks QuickBooks pricing-page titles as specialist products.

Residual defects remain in commercial parsing, seat counts, Hubdoc price extraction, and presentation. Those residuals do not recreate the three blocked canonical defects, do not store the previously wrong first-dollar plan prices, and do not by themselves block one live Harbor generation.

## Commands run

```
git status -sb
git branch --show-current
git log --oneline -15
git rev-parse HEAD
git diff --stat -- services/playbook services/intelligence/match.js scripts/test-playbook-commercial.js scripts/test-playbook.js scripts/verify-native.sh
node scripts/test-playbook-commercial.js
node scripts/test-playbook.js
```

Both test commands exited 0:

```
playbook commercial tests ok
playbook tests ok
```

Live Harbor rebuild, without a model call:

```
node -e "
const { harbor } = require('./services/assessmentEngine/fixtures');
const { collectEvidence } = require('./services/playbook/research');
const { buildDecisionRecord } = require('./services/playbook/decisionRecord');
const { prepareContext } = require('./services/playbook/generate');
const { analyzeProfile } = require('./services/assessmentEngine/profile');
(async () => {
  const profile = analyzeProfile(harbor); profile.id = harbor.id;
  const evidence = await collectEvidence(profile, 'supplier-bills', { fetch: true, timeoutMs: 15000 });
  const decision = buildDecisionRecord({ ...prepareContext(harbor, 'supplier-bills'), evidence });
  console.log(JSON.stringify({
    options: decision.applicable_product_options,
    gold: decision.calculated_commercial_scenarios.credit_product?.scenarios?.all_line_items?.tier?.selected,
    other: decision.calculated_commercial_scenarios.other_products,
    restrictions: decision.mandatory_compatibility_constraints,
  }, null, 2));
})();
"
```

That command fetched 24 pages and recorded no retrieval failures.

Independent probes, without a model call:

- Fetched the official Dext partner, Dext business, QuickBooks, Hubdoc, AutoEntry, and restriction pages and compared published amounts with the live decision record.
- Rechecked the tightened automatic-publish rule against live AutoEntry, Dext, and Hubdoc text.
- Ran Northline `requiredPages` and stored `collectEvidence` with fetch disabled.
- Recomposed the saved 67/100 JSON against the live Harbor decision record and rendered markdown. This reused the saved advisor JSON. It did not call a model.

## Live Harbor decision record

Ranked options after live collection:

| Product | Rank class | Status |
| --- | --- | --- |
| QuickBooks Online | `incumbent` | `promising_conditional` |
| AutoEntry | `published_specialist` | `promising_conditional` |
| Dext | `quote_specialist` | `promising_conditional` |
| Hubdoc | `held_later` | `held_later` |
| Improved manual process | `manual` | `available` |

Gold was selected for 160 credits: 200 credits for `$46` USD per month. Header-only 80 credits selected Silver. Finance remained `$270` weekly labor and `$280.80` base recoverable capacity. Purchase stayed unauthorized. The documented native path remained `All apps → Expenses & Bills → Bills`, then upload and review.

Live restrictions:

- AutoEntry Simple Start unpaid-bill publish block, from `help.autoentry.com/.../1635807-...`
- Dext Simple Start Bill unavailability, from `help.dext.com/.../377056-...`
- Hubdoc automatic publish, from `https://www.hubdoc.com/quickbooks`

## Finding 1. Optional auto-publish language treated as a product hold

**Repaired.**

The previous live record held AutoEntry, Dext, and Hubdoc because optional auto-publish language matched a broad automatic-publish rule. The current rule matches only `to QuickBooks Online, automatically` or `publish automatically to`.

Live AutoEntry help still documents an optional auto-publish setting. Live Dext help still documents an Automatic publishing settings section, and Dext also says that publishing an approved item automatically attaches a PDF. Those pages no longer match the hold rule. Live ranking now keeps AutoEntry as `published_specialist` and Dext as `quote_specialist`.

Live Hubdoc text still says Hubdoc publishes receipts and bills, and their data, to QuickBooks Online, automatically. Hubdoc remains `held_later`. That hold is a documented later comparison, which the first review already distinguished from the AutoEntry and Dext false holds.

The commercial test now requires Hubdoc `held_later`, requires AutoEntry and Dext not to be `held_later`, and requires the Dext PDF-attachment sentence not to extract an automatic-publish restriction. Those assertions passed. The live Harbor record matched them.

## Finding 2. First-dollar parsing stored Dext practice as `$7` and QuickBooks as `$1`

**Repaired.**

Live Dext partner text still contains `$7/client` for Dext AI Assist. The same page still shows practice pricing as per client per month, annual subscription, 10 clients minimum, with the core per-client amount unpublished. The live decision record now stores Dext practice as `monthly_amount: null`, `minimum_clients: 10`, `quote_required: true`, and `core_price_unpublished`. `$7` is no longer stored as the practice plan price.

Live QuickBooks pricing text still begins with `$1` payroll and `$0` ACH amounts, ahead of Simple Start `$38`. The live decision record now stores named QuickBooks plans: Simple Start `$38`, Essentials `$85`, Plus `$140`, and Advanced `$340`. Those regular amounts match the fetched page. The promotional `$19` / `$42.50` / `$70` / `$170` figures were not stored as the plan prices. `$1` is no longer stored as a QuickBooks plan price.

Live Dext business text publishes `$25.21` per month, `$302.50` billed annually, 250 documents, and 5 users. The live record stores that annual-billed business amount. Harbor is an accounting practice, so Dext remains a quote specialist because the applicable practice core price is unpublished.

The commercial test now requires the Dext `$7/client` excerpt to parse as quote-required with a null amount, and requires the QuickBooks excerpt to parse Simple Start as `$38` rather than `$1`. Those assertions passed.

## Finding 3. QuickBooks pricing pages ranked as specialist products

**Repaired.**

The previous live ranking included `Plans & Pricing` and `QuickBooks Online pricing evidence` as `quote_specialist` options. Live ranking now admits only AutoEntry, Dext, and Hubdoc as specialists, plus the QuickBooks incumbent and the manual fallback. Pricing-page titles are absent from `applicable_product_options`.

The commercial test now asserts that ranked options do not include `Plans & Pricing` or `pricing evidence`. That assertion passed.

`calculated_commercial_scenarios.other_products` still labels two QuickBooks commercial rows with the page titles `QuickBooks Online pricing evidence` and `Plans & Pricing`. Those rows now carry the named plan prices rather than `$1`. They are duplicate commercial extracts, not ranked specialist products. Markdown commercial section 6 now lists the ranked options and the canonical narrative, and the saved-packet recomposition did not print those page titles as ranked products.

## Other live-path checks retained from the first review

Gold sizing still works after live fetch. The fetched AutoEntry page contained Bronze `$13` / 50, Silver `$24` / 100, Gold `$46` / 200, Platinum `$103` / 500, Diamond `$298` / 1,500, and Sapphire `$469` / 2,500. Sapphire does not change the 160-credit Gold selection.

Simple Start recovery still works after live fetch. Both official restriction pages were requested and retrieved. Compose of the saved 67/100 JSON against the live record kept Simple Start branches. Markdown contained `Gold is the lowest published tier that covers 160 credits` and `Simple Start`.

Northline order-status research stayed isolated. `requiredPages` for Northline order-status returned no catalog pages. Stored Northline collection with fetch disabled returned no pages.

No production import of the frozen reference playbook was found in `services/playbook/*.js`.

Render now prefers ranked options and the canonical narrative in markdown section 6. The saved-packet recomposition no longer printed the authored AutoEntry, Dext, and QuickBooks commercial objects as the commercial list.

## Remaining defects that do not block one generation

These residuals should be repaired later. They do not recreate the three blocked live-record defects, and they do not store the previously wrong `$7` or `$1` plan prices.

- QuickBooks seat counts are wrong in the canonical record. The parser copies the first `N users` match onto every named plan. Live Simple Start is 1 user, Essentials 3, Plus 5, and Advanced 25. The live record stores `seats: 3` on all four plans. The stored plan prices remain the published regular amounts.
- Hubdoc `$12` USD per month is published on `https://www.hubdoc.com/pricing` and is not extracted. Hubdoc ranking therefore still says the core price is unpublished. Hubdoc remains `held_later` for documented automatic publish.
- Dext business parsing is page-specific. It accepts only `$25.21` or `$302.5`. The live fetched page currently publishes those amounts on the annual view. A later page change would drop the business row rather than fall back to a first-dollar amount.
- QuickBooks promotional prices and the `$1` payroll offer remain on the fetched page and in `published_prices`. They are not stored as named plan prices.
- `other_products` still uses page titles as product names and duplicates the QuickBooks plan table from the followed pricing URL.
- Follow-up retrieval still stored community, experts, Desktop pay-bills, and inventory-bill pages.
- Stored Harbor excerpts remain shorter than a live refresh. Gold sizing and Simple Start recovery still depend on a successful refresh.
- Compose still rewrites only two known contradiction phrases. Validation still does not reject a wrong seat count or an omitted Hubdoc `$12` amount.
- Targeted tests still inject restriction fixtures and do not run live `collectEvidence`. This review ran that live path independently.
- Toolkit checklist steps from a live advisor packet were not regenerated here, because no playbook was generated.

Account tests, a supervised pilot, a Dext practice quote, a conditional recommendation, and unknown cash savings remain expected. They are not generation blockers.

## What this review does not claim

This review does not assign a new playbook quality score. It does not claim owner acceptance, commercial readiness, or willingness to pay. It does not claim that native QuickBooks capture, AutoEntry, Dext, or Hubdoc will work in a Harbor account. It does not treat the frozen 84/100 reference as authoring content. It does not authorize deployment, live billing, or a complete-assessment release. No playbook was generated for this review. One live Harbor generation may proceed. Human expert review is still required after that generation.

## Independence

Independent review was performed by this reviewer. Product files were not modified. The frozen reference was not used as authoring input.
