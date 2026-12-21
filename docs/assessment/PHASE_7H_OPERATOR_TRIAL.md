# Phase 7H operator trial

Status: BLOCKED. It needs people. Nothing here has been run or simulated.

## Part 1: labels, before seeing advice

1. Give the operator only `phase-7h/review-kit/operator-facts.md` and `operator-labels.csv`.
2. The operator records likely causes, active work, waiting, rework, repeat demand, and acceptable first actions. Several answers can be right.
3. A second operator does the same alone. Record every disagreement.

## Part 2: can they use the sheet unaided?

Give the operator one decision sheet and its toolkit. Do not explain anything. Record:

| Case | First action found | Source of facts found | Stop rule found | Responsible person found | Minutes | Errors | Asked for help | Blocked at |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| | | | | | | | | |

Pass: all four found without help, in every case. An account check that could not be done stays open.

## Part 3: blinded review

The reviewer fills in `review-sheet.csv` before opening `KEY.json`. Phase 7H passes only if it is preferred on two of three businesses, nothing is less safe, and the first action fits on an independent unseen case. The kit's third business is a development fixture and does not count as unseen. The two styles differ, so a careful reader may guess which is newer. Record it if so.

To add an unseen business, have someone else write the facts and the answer key. Run it on commit `18896b1c` or later without changing the method.

## Part 4: timing

1. Take the first sample for the customer.
2. Compare the current way with the step the sample points to. Add saved replies as a control where the work is replies.
3. Use at least ten matched cases per method and rotate the order.
4. Record eligible share, finding, writing, review, correction, waiting, setup, repeat demand, errors, and exceptions. For prevention, count messages per order or per shipment.

Ten cases per method is a first look. **Decide the larger test before running it:**

- Smallest saving that matters (D): 3.12 minutes for Northline and 5.2 for Redcedar, adjusted for the observed eligible share.
- Cases per method: 2 × (2.8 × S / D)², at least 30. S is the spread (standard deviation) seen in the first look. With S = 4 and D = 3.12, the formula gives 26, so use 30.
- Accept a method only if the 95% range for its saving is above zero, its average saving is at least D, critical errors do not rise, and no required handover is missed.
- Accept a paid or more complex method only if its saving over the simpler method is worth more than its cost.
