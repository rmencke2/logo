# Synthetic examples

These cases are invented. The outputs were written from the rules, and no model was run.

## A clear status

Input:

question: Asks where the shipment is
status: In transit
event date: 4 March
check: clear
other request: no
reply language: English

Expected output:

Hello,

Thank you for your message. The carrier shows your shipment in transit as of 4 March.

Kind regards

## A message a person must handle

Input:

question: Asks where the shipment is
status: In transit
event date: 4 March
check: conflicting states
other request: no
reply language: English

Expected output:

NEEDS_CHECK: conflicting states
