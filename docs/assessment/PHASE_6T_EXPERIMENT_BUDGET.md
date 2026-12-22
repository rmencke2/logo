# Phase 6T experiment budget

Date: 20 Dec 2026, Europe/Rome.

Owner authorization: Phase 6T permits a bounded generation experiment. Spend stays fail-closed unless `ASSESSMENT_ALLOW_MODEL_SPEND=1` is set for the generation command.

| Item | Limit |
| --- | --- |
| Model | `gpt-6.2-sol` |
| Ceiling | `$3` |
| Calls | One senior-advisor call and at most one repair |
| Retrieval | Official-page fetch only. Retrieval cost recorded as `$0` because no paid search API was used |
| Out of scope | Complete assessments, Northline or Fieldnote generation, deployment, live billing |

Successful current Harbor run: `$0.3036`. The first automated packet cost `$0.2715`. An earlier authorized call crashed after generation and its cost was not retained. Later re-renders of the current packet made no new model call.
