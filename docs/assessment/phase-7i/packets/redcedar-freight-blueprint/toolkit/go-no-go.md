# Go/no-go

- [ ] Choose the next step only if this is true: at least 27 of the 30 timed rows are complete, and one cause takes clearly more time than the rest.
- [ ] If no cause stands out, keep the current process.
- [ ] Use a saved reply only after the lookup is confirmed. Until then a person handles the status email whenever one of the stop rules applies.
- [ ] Test an assistant only if writing is the main cost, saved replies did not fix it, and every synthetic case passes. The owner must approve any purchase.
- [ ] No purchase decision in this blueprint.

## Stop rules for every status email

- [ ] Not exactly one shipment matches
- [ ] The event was not read on an approved source (carrier page)
- [ ] The owner has not tested this carrier on this account
- [ ] The event date is missing, is not one full date with a year, is in the future, or is older than the owner allows
- [ ] The owner has not set the time zone and the age limit
- [ ] Two sources disagree
- [ ] The status is missing, or is not one of the approved statuses
- [ ] Only a record state is known: pending, processing, label purchased, or cancelled
- [ ] The message asks for anything else, such as a date, a guarantee, or a change
