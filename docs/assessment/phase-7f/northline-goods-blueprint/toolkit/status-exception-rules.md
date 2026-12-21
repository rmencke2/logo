# Exception handling rules

Purpose: keep refunds, order edits, and unknown orders out of the automatic path.

- Unknown order number: exception queue. Do not invent a status.
- Refund request: stop. A person handles the refund.
- Address or item change: stop. A person handles the order edit.
- Status found: draft the reply. A person sends it.
