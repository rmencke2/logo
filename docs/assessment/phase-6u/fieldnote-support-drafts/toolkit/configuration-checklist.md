# Configuration checklist

Purpose: give the support lead and account owner the next setup actions without opening raw playbook JSON.

Opportunity: support-drafts
Decision: Start in the existing Intercom Inbox with a no-purchase, test-only manual dry run. Validate teammate-facing Copilot separately; use Notion as the second incumbent path for approved page lookup. Keep Fin automatic customer answers off.

Use a non-production account named by the owner. Keep consequential actions behind a person.

- [ ] Support lead: Nominate pilot agents and a reviewer; prepare the fictional question, approved source, and no-send baseline. Done when: An agent can complete the dry run without real customer or payment data.
- [ ] Knowledge owner: Approve the topic-to-source index and flag stale, internal-only, and excluded content. Done when: Each eligible topic has a current, reviewed source or an explicit no-answer route.
- [ ] Account owner: Record the current edition, hosting, permissions, and automation affecting pilot channels. Establish a test-only conversation before testing in the account. Done when: The code-free manual path works and no automated customer answering is in scope.
- [ ] Engineering and support lead: Validate restricted inputs, retrieval, draft isolation, and no-send behavior with the pilot suite before any live assisted case. Done when: Required test evidence is recorded or the path is reverted to manual.
- [ ] Budget owner: Review current spend and any required written terms separately from the pilot. Done when: No paid change is made without explicit authorization.

## Documented product steps

- [ ] Intercom: Intercom Inbox → open the conversation → composer → person sends
  - [ ] Open the conversation in the Intercom Inbox.
  - [ ] Prepare the reply in the Inbox composer. Do not send it yet.
  - [ ] Leave Copilot off for the first dry run. Validate Copilot separately, and only then review a Copilot draft against the source article before any send.
  - [ ] A person sends the reply. Leave automatic customer answers off.
- [ ] Confirm expected result: A reviewable draft in the Inbox. No customer reply is sent until a person acts.
- [ ] Notion: Notion search for pages and content
  - [ ] Search the approved Notion pages for the customer question.
  - [ ] Copy only the matching approved passage into the draft.
  - [ ] If no approved page matches, stop and send the ticket to a person.
- [ ] Confirm expected result: A cited internal page, or an exception if no approved page matches.

## Restrictions

- [ ] Intercom: The page documents Fin answering customers. Automatic customer replies conflict with a person-sends gate until a draft-only or hold setting is shown.
- [ ] Intercom: The page documents Fin answering customers. Automatic customer replies conflict with a person-sends gate until a draft-only or hold setting is shown.

## Stop

- [ ] Stop the assisted path if it can send or refund, can ingest payment data or unapproved context, cannot substantiate claims from approved sources, or does not beat the improved manual baseline at the agreed quality level. Continue the improved manual process where a human-only channel is confirmed.
