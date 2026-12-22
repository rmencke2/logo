# Configuration checklist

Purpose: give the support lead and account owner the next setup actions without opening raw playbook JSON.

Opportunity: shipment-status
Decision: Test the existing ShipStation status path first and Gmail's draft and human-send path second. Keep the improved manual process as the fallback and the benchmark. Do not buy software, activate a new carrier connection, or start an API build for the first pilot.

Use a non-production account named by the owner. Keep consequential actions behind a person.

- [ ] Operations lead: Assign a pilot coordinator and exception owner; define what qualifies as a usable event and capture expectations for the test cases.
- [ ] Pilot coordinator: Test the incumbent ShipStation lookup on authorized historical cases; log carrier or shipment type when known, match result, event evidence, and timing.
- [ ] Pilot coordinator: Run the no-recipient Gmail Drafts test after the lookup; verify Drafts and Sent behavior with a separate internal manual-send test.
- [ ] Customer account owner: Record plan or edition and confirm which approved drafting features are available. Do not activate a trial, upgrade, or change data-sharing settings for the dry run.
- [ ] Operations lead: Run the standardized manual benchmark, then the conditional assisted tests, including exception, send, and booking controls.
- [ ] Owner authorization: Before considering paid expansion, verify spend, obtain any required written quote, and make a separate commercial decision after account gates pass.

## Documented product steps

- [ ] Gmail: Gmail Drafts. A person opens the draft and sends it.
  - [ ] Write the reply in Gmail and leave it in Drafts. Official help says Gmail automatically saves messages being worked on in Drafts.
  - [ ] A person reviews the draft against the source record.
  - [ ] A person sends the message. Do not enable an automatic send.
- [ ] Confirm expected result: A saved draft. No customer message leaves until a person sends it.

## Restrictions

- [ ] Keep these off: automatic sending and booking changes.

## Stop

- [ ] Stop the affected assisted path if shipment identity or status cannot be verified, the person-send gate cannot be demonstrated, booking actions are reachable by the assistant, or assisted handling does not improve on the manual benchmark. Keep unresolved requests with a person.
