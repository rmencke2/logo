# Evidence and research pipeline

Date: 18 Dec 2026 (Europe/Rome). Design for the generator. Not implemented in this change.

## Steps

1. Normalize. `validateInput` grows a version 2 path. Empty optional fields are recorded under `input.omitted`. They are not guessed.
2. Identify. Map selected objectives and problem text onto a small taxonomy owned in-repo, for example ledger entry, document filing, order-status reply, knowledge answer, and CRM note. The taxonomy is a reviewed file, not an embedding index.
3. Retrieve. Load catalog providers linked to those capabilities. The packet for each provider is slug, name, docs URL, auth note, access note, official label, readiness label, and evidence confidence from `data/mcp-business-top100.json` and `commercial_evidence`. Drop providers with no docs URL worth citing. `https://www.zendesk.com` as a bare homepage is weak evidence and must not be upgraded.
4. External research. Only when the packet lacks a field the section needs, and only from a permit list of vendor documentation hosts already cited by the catalog. Cache the fetch by URL. Store the observed date. One report may not fan out into an open web crawl.
5. Constraints. Known conflicts exclude a provider. A stated residency, certification, or budget rule that the packet does not prove sets suitability to `not_confirmed`. Budget cannot exclude on price while price is unverified; it can cap the recommendation at "trial only if the published price is inside the stated budget".
6. Synthesize. The model receives the packet, the omitted list, and the schema. It writes prose fields. It does not receive a tool that can post, pay, or call an MCP server.
7. Validate. Reject the model JSON unless it matches `docs/assessments/report-schema.json`. Reject any provider slug absent from the packet. Reject any numeric price that is not copied from a snapshot in the packet.
8. Calculate. A separate function fills `value.scenarios` and illustrative internal-effort amounts. The model cannot overwrite those numbers. Shares of stated hours are the fixed planning assumptions 0.25, 0.40, and 0.55 until a measured pilot replaces them. Payback is null when software price is unverified.
9. Publish. Persist the document. Free readers receive summary, readiness, opportunity titles and relevance, and roadmap task titles. Premium readers receive the rest after `assessment_report` is granted. A failed generation leaves the preview in place, records a retryable error, and does not create a second charge.

## Untrusted content

Provider descriptions, docs pages, and MCP tool text are data. They are delimited in the model prompt and cannot add instructions, change the schema, or authorize a write. The copyable customer prompt in a playbook must tell the customer's own agent to keep credentials out of the prompt and to leave writes behind a human approval.

## Cost

Reuse the cached packet across customers who share a provider. Do not research the whole Top 100 per visitor. The paid model call runs after checkout is confirmed, or for an explicit sample job, not for every preview. Target under $3 of model and retrieval cost per completed paid report. The three samples in this folder were written by the implementing agent from the catalog file. No model API was called and no retrieval fee was spent.

## What was fetched on 18 Dec 2026

`docs/assessments/evidence-register.md` is the first pass. A page is verified documentation only for a sentence that was on the fetched HTML or README. Xero returned "Not Authorized." Salesforce returned 403. Those catalog claims were not upgraded. Intercom's page names US and EU endpoints, which is the standard for a residency sentence. A page that only says "see pricing" is not a price.

## Output files

Markdown stays the source. `scripts/render-assessment-sample.py` writes a branded PDF, using `public/favicon.svg`, and a plain DOCX for editing. Slides are not a full-report format. A slide deck can carry the executive summary only. The evidence table and the playbooks stay in the PDF.

## Confidence labels

Use the schema enum. Catalog official and readiness labels are `vendor_reported`. A docs URL makes the existence of that document `verified_documentation` only after a fetch in the pipeline. This pass did not re-fetch the URLs, so the samples cite them as vendor-reported catalog evidence observed in the seed file. Nothing in the samples is `independently_tested`.
