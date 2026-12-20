# Phase 7C adaptive clarification

Date: 20 Dec 2026, Europe/Rome. Status: decision logic implemented and tested. No public questionnaire was deployed.

The existing assessment questionnaire and profile schema still leave recommendation-critical facts unanswered: current plans, permissions, spend, mixed-work splits, residency, and product eligibility. Phase 7C adds a bounded clarification stage. It does not replace the public questionnaire.

## Decision logic

`services/blueprint/clarify.js` inspects the analyzed profile and returns at most five unanswered questions. The ranking prefers questions that change:

1. Product eligibility
2. Existing subscription entitlements
3. Required permissions
4. Security restrictions
5. Workflow volumes
6. Financial assumptions
7. Implementation complexity

Questions name the customer's own stack, workflows, forbidden actions, and residency rule. A question is omitted when the profile already states the fact. Volume questions are omitted when the profile already states volume.

## Skip and unknowns

- Users may skip any question.
- Answers are never invented.
- A skipped or blank answer stays `null`.
- If any selected question remains unanswered or skipped, the recommendation stays conditional.
- Production authorization and purchase authorization stay false after answers are recorded.
- Documentation is still not account proof.

`applyClarificationAnswers` records only answers for questions that were actually asked. An unknown question id does not create a new fact.

## Tests

`node scripts/test-blueprint.js` checks:

- three to five questions
- every answer starts `null`
- skip is allowed
- a skipped answer stays null and the recommendation stays conditional
- an invented answer for an unasked id is ignored
- the unseen Redcedar profile produces stack-specific questions

## Release restriction

This stage is internal decision logic. A new public questionnaire requires owner approval. Commercial release remains unapproved.
