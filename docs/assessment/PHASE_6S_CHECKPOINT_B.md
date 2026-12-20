# Phase 6S Checkpoint B — Harbor supplier-bill reference playbook

Date: 20 Dec 2026, Europe/Rome. Status: reference playbook drafted for owner review. Not a customer deliverable. Automation has not started.

## Deliverable

- Canonical record: `docs/assessment/phase-6s/harbor-supplier-bill-playbook.json`
- Human-readable playbook: `docs/assessment/phase-6s/Harbor-Ledger-Supplier-Bill-Playbook.md`
- HTML: `docs/assessment/phase-6s/Harbor-Ledger-Supplier-Bill-Playbook.html`
- PDF: `docs/assessment/phase-6s/Harbor-Ledger-Supplier-Bill-Playbook.pdf`
- Evidence ledger: `docs/assessment/phase-6s/evidence-ledger.json`
- Renderer: `node scripts/render-phase-6s-playbook.js`

The renderer reads the canonical record and the markdown. It fails if the first action, finance figures, purchase hold, or conditional status disagree.

## Decision

Keep QuickBooks Online. Keep a person on every ledger write. Classify documents before capture. Test native QuickBooks bill upload first as a baseline. If native capture cannot create a reviewable unpaid bill, evaluate Dext first among specialists. Keep AutoEntry as the priced alternative. Do not buy anything yet.

Status: `promising_conditional`. Preferred product: none. Purchase authorized: no.

## Research

Stored intelligence was used first. Official pages were then retrieved on 20 Dec 2026. No model call was made. No hosted extraction was run.

## Finance

`$270` weekly and `$468` base monthly capacity, recomputed from the Harbor fixture. Cash savings remain unknown.

## Out of scope

No complete assessment regeneration. No Northline or Fieldnote work. No architecture automation. No deploy. No live billing.
