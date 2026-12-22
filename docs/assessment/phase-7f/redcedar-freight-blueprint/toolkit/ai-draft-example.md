# Synthetic examples

These cases are invented. The outputs were written by hand, and no model was run.

## A clear status

Input:

question: Asks where the shipment is
status: In transit
event date: 4 March
other request: no
reply language: English

Expected output:

Hello,

Thank you for your message. The carrier shows your shipment in transit as of 4 March.

Kind regards

## A status that needs a person

Input:

question: Asks where the shipment is
status: Delivery exception
event date: 
other request: no
reply language: English

Expected output:

NEEDS_CHECK: status is delivery exception

## A message with another request

Input:

question: Also asks the team to change a booking
status: In transit
event date: 4 March
other request: yes
reply language: English

Expected output:

NEEDS_CHECK: the message contains another request
