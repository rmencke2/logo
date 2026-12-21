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

- What is known: Not settled. The feature page says staff can look up status. It does not show the search steps.
- Rule until answered: The coordinator records the steps on this account.
- Screen or menu found: ________
- Seen by and date: ________

### Which screen shows the tracking status?

- What is known: Not settled. Icons show the status, and tracking links appear on orders and shipments. The screen name is not given.
- Rule until answered: The coordinator records the screen.
- Screen or menu found: ________
- Seen by and date: ________

### Where does the latest event come from?

- What is known: The tracking link opens the carrier page with the latest scan events.
- Rule until answered: Read it there.
- Screen or menu found: ________
- Seen by and date: ________

### Where does the event date come from?

- What is known: Not settled. The API carries a timestamp for each event. No page shows that the app displays it.
- Rule until answered: Copy the date from the carrier page. If it is not shown, a person handles the message.
- Screen or menu found: ________
- Seen by and date: ________

### Which carriers and shipment types are covered?

- What is known: Not settled. Most major carriers update automatically, and ShipStation says it can track LTL freight. No list was retrieved.
- Rule until answered: Test each carrier in use. An untested carrier goes to a person.
- Screen or menu found: ________
- Seen by and date: ________

### How is an old or conflicting event handled?

- What is known: Not settled. No official rule was retrieved.
- Rule until answered: A person handles it.
- Screen or menu found: ________
- Seen by and date: ________

## Limits set by the workflow owner

- Time zone for carrier events: ________
- Oldest carrier event that may be used: ________ days
- Carriers and freight types tested: ________
- Person who takes unresolved status emails: ________

## Stop rules

That person takes over if any of these is true:

- [ ] Not exactly one shipment matches
- [ ] The event was not read on an approved source (carrier page)
- [ ] The owner has not tested this carrier on this account
- [ ] The event date is missing, is not one full date with a year, is in the future, or is older than the owner allows
- [ ] The owner has not set the time zone and the age limit
- [ ] Two sources disagree
- [ ] The status is missing, or is not one of the approved statuses
- [ ] Only a record state is known: pending, processing, label purchased, or cancelled
- [ ] The message asks for anything else, such as a date, a guarantee, or a change
