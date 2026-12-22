# Toolkit inspection — Harbor supplier-bill reference v1

Date: 20 Dec 2026, Europe/Rome. Inspection of the frozen Phase 6S toolkit before treating it as an accepted engineering reference.

The toolkit is usable for a supervised Harbor pilot. It is accepted as the engineering reference toolkit with the gaps below recorded. Those gaps are not a reason to keep rewriting the manual Harbor packet.

## Assets present

| Asset | Role | Inspection |
| --- | --- | --- |
| `toolkit/synthetic-pilot-documents.html` | Synthetic unpaid bill, sales invoice, paid receipt, duplicate, unreadable scan, wrong-client bill | Each document is labeled synthetic. Expected results match the supplier-bill workflow. |
| `toolkit/measurement-worksheet.csv` | Baseline and pilot timing | Columns cover minutes, corrections, duplicates, exceptions, human post, and wrong type or client. |
| `toolkit/configuration-checklist.md` | Native, Dext, and AutoEntry setup | Keeps auto-publish off and requires a named test company. |
| `toolkit/product-demo-questionnaire.md` | Vendor demonstration questions | Asks unpaid-bill, receipt, sales-invoice, auto-publish, duplicate, client, plan, credit, price, trial, and data-location questions. |
| `toolkit/vendor-quotation-request.md` | Practice quote request | States that a business-plan price is not a practice quote. Client count and plan remain unknown. |
| `toolkit/go-no-go-worksheet.md` | Pilot decision | Requires every expected result, a time improvement, and a hold when budget or quote is unknown. |

## Completeness findings

1. The playbook lists the toolkit files. The PDF does not attach them. Delivery is by adjacent files, not a single customer package.
2. `SYN-BAD-001` is an HTML page. Native QuickBooks upload accepts PDF, JPEG, JPG, GIF, or PNG. The customer must print or save the page before upload.
3. The configuration checklist does not repeat the fewer-than-10-clients Dext quote check.
4. The go/no-go worksheet names Hubdoc even though Hubdoc is a later comparison.
5. The measurement worksheet has blank rows only. It does not compute median minutes.
6. No operating prompt or bookkeeper script is included. The Harbor opportunity can be executed without one.
7. Toolkit content agrees with the canonical decision: keep QuickBooks Online, keep a person on every write, test native capture first, buy nothing yet.

## Acceptance for engineering use

The toolkit is complete enough to serve as the Harbor reference for automation. Automated generation should close the delivery gap by packaging the generated assets with the playbook, keep every synthetic document labeled, and generate only assets that reduce effort for the specific opportunity.
