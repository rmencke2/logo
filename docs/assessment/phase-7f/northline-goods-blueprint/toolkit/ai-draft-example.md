# Synthetic examples

These cases are invented. The outputs were written by hand, and no model was run.

## A clear status

Input:

question: Asks where the order is
status: Fulfilled
other request: no
reply language: English

Expected output:

Hello,

Thank you for your message. All the items in your order have been fulfilled. We cannot confirm delivery from this status.

Kind regards

## A status that needs a person

Input:

question: Asks where the order is
status: On hold
other request: no
reply language: English

Expected output:

NEEDS_CHECK: status is on hold

## A message with another request

Input:

question: Also asks the team to issue a refund
status: Fulfilled
other request: yes
reply language: English

Expected output:

NEEDS_CHECK: the message contains another request
