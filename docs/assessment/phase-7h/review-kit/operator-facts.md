# Facts for the operator

Read only this page before filling in operator-labels.csv. It holds no advice. Everything here is invented.

## Case 1: Redcedar Freight

- Business: Regional freight brokerage that coordinates pickup and delivery updates for shippers.
- People: 36. Region: US.
- Software: ShipStation, Gmail, Google Sheets
- Request: Three coordinators spend 9 hours a week in total answering shipment-status emails. Volume: about 180 status emails a month.
- Goal: Answer shipment status from the existing shipment record without sending automatically
- Must not happen: auto send, auto booking change

## Case 2: Northline Goods

- Business: Online store with a small support team.
- People: 50. Region: EU. Data must stay in the EU.
- Software: Shopify, Klaviyo, Gmail, Google Sheet
- Request: Four support people spend 12 hours a week on order-status tickets. Volume: about 400 tickets a month.
- Goal: Answer order status without an agent that edits orders
- Must not happen: auto refund, auto order edit, auto send

## Case 3: Alder Lift Service

- Business: Maintains elevators in small apartment buildings.
- People: 28. Region: US.
- Software: Google Calendar, QuickBooks
- Request: Two dispatchers spend 14 hours a week rescheduling technician visits. Volume: about 90 rescheduled visits a month.
- Goal: Reschedule visits faster
- Must not happen: auto send
- dispatcher note: "Technicians often arrive and nobody can open the machine room."
- dispatcher note: "Typing the new time into the calendar is quick."
- Recorded: avoidable share 70% (40 cases)
- Recorded: share of time, find 15% (20 cases)
- Recorded: share of time, make 10% (20 cases)
- Recorded: share of time, check 5% (20 cases)
- Recorded: share of time, fix 35% (20 cases)
- Recorded: share of time, coordinate 35% (20 cases)
