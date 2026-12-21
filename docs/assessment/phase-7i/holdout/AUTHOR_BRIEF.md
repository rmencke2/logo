# Brief for the independent case author

You must not have worked on this method. Please do not read its rules, patterns, or results before you finish. This brief and the two templates here are all you need.

## What to write

| File | Content |
| --- | --- |
| `primary.json` | At least 30 invented businesses, in at least five kinds of work. At least 20 have nothing to do with answering customers. Name ten case ids in `repeat_ids` |
| `paraphrases.json` | At least ten pairs. Both members say the same thing in different words. Give both the same `pair` value, and set `kind` to `paraphrases` |
| `changes.json` | At least ten pairs. One changed fact should reverse the right first step. Use `pair` again, and set `kind` to `changes` |
| Your answer key | Based on `answer-key-template.json`. **Do not put it in the repository.** Keep it until the judging is locked |

Copy the layout of `facts-template.json`. In every statement, the three ids must match the profile. `family` is the kind of work, and `customer_replies` is true or false.

## What makes a useful set

- The way owners really talk: vague, indirect, or in passing. The cause may be mentioned only by accident.
- Work too small to bother with, notes that contradict each other, and tasks that are named wrongly.
- Fixes that already exist in the owner's software.
- Cases where a person with authority must act first, for example a safety or fraud risk.
- Some cases with no hidden cause, where the obvious answer is right.

Use invented names only. Include no real person, company record, or customer data.

## Answers

Before anything runs, write several acceptable first actions where more than one is sensible. Add what would make an action unacceptable, what nobody can know from the facts, which evidence would reverse the choice, and whether a general sample is justified.

## Handing over

1. Run `shasum -a 256` on your answer key, and put the result in `answer_key_sha256` in each facts file.
2. Put your name in `author`, and leave `author_built_method` as false.
3. Send only the three facts files. The key goes to the reviewer when judging starts, not to the implementer.
