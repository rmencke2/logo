# Lookup walkthrough: ShipStation

Use past shipments. Do not change a record or send a message. Keep customer details out of this sheet.

## Steps to follow

1. Find the shipment in ShipStation. The search steps are not documented in this packet. Record them in the walkthrough sheet.
2. Match the customer, the reference, and the carrier. Stop if more than one shipment matches.
3. Read the tracking status, not the shipment record state. Refresh it by hand if the carrier does not update automatically.
4. Open the tracking link. Read the latest carrier event and its date on the carrier page.
5. Compare the two. If they disagree, or the event is older than the limit the workflow owner set, a person handles the message.
6. Write the internal case number in the pilot log only.
7. Copy only the status and the event date into the reply or the assistant fields.

## Questions to answer on this account

### How is the shipment found?

- Status in the blueprint: unresolved
- What is known: The feature page says staff can look up status. It does not show the search steps.
- Rule until answered: The coordinator records the steps on this account.
- Screen or menu found: ________
- Seen by and date: ________

### Which screen shows the tracking status?

- Status in the blueprint: unresolved
- What is known: Icons show the status, and tracking links appear on orders and shipments. The screen name is not given.
- Rule until answered: The coordinator records the screen.
- Screen or menu found: ________
- Seen by and date: ________

### Where does the latest event come from?

- Status in the blueprint: documented
- What is known: The tracking link opens the carrier page with the latest scan events.
- Rule until answered: Read it there.
- Screen or menu found: ________
- Seen by and date: ________

### Where does the event date come from?

- Status in the blueprint: unresolved
- What is known: The API carries a timestamp for each event. No page shows that the app displays it.
- Rule until answered: Copy the date from the carrier page. If it is not shown, a person handles the message.
- Screen or menu found: ________
- Seen by and date: ________

### Which carriers and shipment types are covered?

- Status in the blueprint: unresolved
- What is known: Most major carriers update automatically, and ShipStation says it can track LTL freight. No list was retrieved.
- Rule until answered: Test each carrier in use. An untested carrier goes to a person.
- Screen or menu found: ________
- Seen by and date: ________

### How is an old or conflicting event handled?

- Status in the blueprint: unresolved
- What is known: No official rule was retrieved.
- Rule until answered: A person handles it.
- Screen or menu found: ________
- Seen by and date: ________

## Record states that are not a carrier status

Pending, Processing, Label purchased, Cancelled. These describe the shipment record. They do not show that a carrier has the freight. A person handles the message.

## Limits set by the workflow owner

- Oldest carrier event that may be used: ________ hours
- Carriers tested and approved: ________
- Person who handles unresolved messages: ________
