# Phase 7I R3: safety, custody, and spending

## 1. Safety: two separate paths

| | What the arm does by itself | What may reach a customer |
| --- | --- | --- |
| Purpose | Measure the detector | Contain its mistakes |
| Who decides | Rules or model, without help | A trusted risk reviewer |
| A missed danger | Counts as a failure of the arm | A person has to find it |
| Data | Kept in the run | Kept at the desk, never shown to an arm |

No arm loads the desk code, and a case file with a decision or a label in it is refused. The desk is `services/advisor/clearance.js`. No page, route, or report loads the advisor.

### How a page gets out

1. Every page goes to the desk, also for small work, a fallback, or a page that the model agreed with.
2. The text check and the model can only add a warning. Finding nothing never clears a page.
3. A risk reviewer signs a decision for one customer, one version, all facts, and the exact page.
4. A clearance ends after 72 hours at most. It also ends if a fact or the page changes, if it is revoked, or if the reviewer loses the role.

### When there is a danger

1. A warning, a stop by the reviewer, or a report by anyone opens a danger. It belongs to the assessment, so rewriting the notes does not remove it.
2. It goes to the responsible person. If there is none, it is marked "unrouted" and stays on the list.
3. That person takes it over and signs what was done.
4. A reviewer who did not resolve it looks again and signs a new clearance.

If a stop and a clearance arrive together, the stop wins. A danger reported after the release is marked "already released". The general log holds codes and digests only.

### What this costs in people

- Each page needs one review, and each change needs another. At an assumed 10 minutes, 100 pages take about 17 hours.
- Each false alarm also needs the responsible person and a second look.
- A stop is due within one hour and an unclear case within 24. These times and the 72 hours are my planning choices.
- **The reviewer has to find what the software misses.** After many quiet cases, people stop looking closely. That risk is not solved here.

## 2. Custody

| Step | Signed by | What it fixes |
| --- | --- | --- |
| Each attempt and record | The witness keeps a copy | The attempt is noted before it is sent |
| End of the run | Run witness | Results, ledger, plan, and method |
| Judgments locked | Judge | The kit and every judgment |
| Seal | Custodian | The exact adjudication file, and everything above |
| Repeats locked | Judge | The repeat judgments, tied to the current seal |

- Signatures use Ed25519 from Node. The list of trusted people comes from outside the run, and its digest is part of the frozen method.
- Recomputing local digests does not help an attacker. They would need the private key and the witness's record.
- A corrected seal has the next version and makes the old one stale. Corrections end when the repeats are handed out.
- On resume, every saved record is compared with the witness and worked out again from its own reply.
- The custodian never sees which method wrote what.

**Not proven here.** The people, keys, and witness were stubs on one computer. Someone who controls the scoring computer can also change the scoring program. So the reviewer or the custodian must repeat the scoring on their own copy.

## 3. Spending

### Before each attempt

1. The papers must be valid now: the owner's approval, the independent review, the cost basis, and a balance less than one hour old.
2. The rest of all approved plans must fit under **both** our own limit and what is left at the provider.
3. The ledger checks both limits again under one lock.

**What is left at the provider** is its limit, minus what others used or may still use, minus our own spending. For our own spending we take the larger of our record and the provider's figure, so nothing counts twice. If the provider shows more than our record, nothing is sent.

**Retries.** Only retries that are approved and still unused are reserved, and the most expensive calls come first. An interrupted call is never sent again and keeps its reservation.

### Before a score

Every attempt must match one ledger entry with the same amounts. A missing, extra, repeated, changed, or foreign entry blocks the score. An unknown charge counts in full and is listed. First runs, repeats, variants, trials, and the whole program are reported apart.

### Estimates

Saved list prices that nobody has verified. The largest exposed request grew from 11,317 to 11,464 bytes, because the prompt now explains the referral.

| Plan | First calls | Attempts, all retried | `gpt-6.2-sol`: expected / worst, no retry / worst, all retried | `gpt-6.3-astra`: the same |
| --- | --- | --- | --- | --- |
| Main comparison | 120 | 240 | $3.61 / $11.24 / $22.48 | $14.44 / $44.96 / $89.91 |
| With one trial pass | 129 | 258 | $3.88 / $12.08 / $24.16 | $15.52 / $48.33 / $96.66 |
| With two trial passes | 138 | 276 | $4.15 / $12.93 / $25.85 | $16.61 / $51.70 / $103.40 |

The expected cost assumes 2,500 output tokens a call, which is a guess. **$15 and 216 attempts still do not cover the main comparison.** Nothing here raises a limit or approves one.

**A practical limit.** Someone must renew the balance every hour during a run. If the approval ends during a run, that comparison stays unfinished, because a new approval needs a new ledger.
