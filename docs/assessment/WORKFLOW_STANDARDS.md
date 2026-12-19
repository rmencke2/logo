# Workflow standards

A priority workflow is a directed graph, not a pair of boxes.

Each node has an id, a role, and a label. Roles are `trigger`, `action`, `decision`, `approval`, `exception`, and `outcome`. Each graph includes every role at least once. Edges are `{ from, to }` and there are at least three.

Labels name the actor, the system, and the business object. "A person" and "the existing system" are not labels.

A supplier-bill graph keeps three objects distinct:

- a supplier bill that a person may post
- a sales invoice, which is not created by the bill workflow
- a paid expense, which is filed or matched and is not posted as a new bill

An action that posts, pays, refunds, or sends stays behind an `approval` node. If the product capability is not in a verified claim, the node label says the step is conditional.

The first benchmark is the supplier-bill workflow for a bookkeeping practice. The same graph rules apply to every other priority workflow.
