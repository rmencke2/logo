# Synthetic examples

> Do not start here. Use this part only if the sample shows that writing takes most of the time.

These cases are invented. The outputs were written from the rules, and no model was run.

## A clear status

Input:

question: Asks where the shipment is
status: In transit
event date: 4 March 2026
check: clear
other request: no
reply language: English

Expected output:

Hello,

Thank you for your message. The carrier shows your shipment in transit as of 4 March 2026.

Kind regards

## A message a person must handle

Input:

question: Asks where the shipment is
status: In transit
event date: 4 March 2026
check: conflicting states
other request: no
reply language: English

Expected output:

NEEDS_CHECK: conflicting states
