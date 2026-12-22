# Owner feedback plan: five conversations in one week

**This is a plan, not an authorization.** Nobody has been contacted. It can start once the founder approves it, separately from any model run or the 60-case study. No software is shown to customers, no money is taken, and real owner data never enters the experimental runner.

## Who

Five owners in one segment that the founder can reach and that carries little risk. The proposal is owner-run trade businesses with 3 to 15 people that quote jobs, such as sign makers, picture framers and small print shops. Leave out health, childcare, finance and legal work. Change the segment if the founder can reach another one faster.

## Invitation (draft)

> Hi [name], I'm talking to a few owners of small [trade] businesses about the work that eats their week. Would you have 30 minutes on [day] for a call? I'm not selling anything on the call. I'd like to hear about one recent task that cost you more time or money than it should, and then share how I'd think about a first step. Anything you tell me stays between us, and I only write down what you agree to.

## The call, 30 minutes

1. **Consent, 1 minute.** "May I take short notes? I won't record the call, I'll leave out names and customer details, and I'll delete my notes if you ask."
2. **A recent costly task, 8 minutes.**
   - "Tell me about the last time something took far longer than it should."
   - "What did it cost you?"
   - "How do you handle it today?"
   - "What do you already know about why it happens?"
   - "What decision are you facing about it?"

   Do not mention AI.
3. **A walkthrough, 10 minutes.** Choose one of these:
   - a fictional example that the founder has already reviewed;
   - a short first-step note that the founder writes by hand during or right after the call, using only what the owner said.

   Write down anything that the founder added from their own knowledge.
4. **Reaction, 8 minutes.**
   - "What, if anything, was new to you?"
   - "What would this have saved you from looking up?"
   - "What would you do tomorrow?"
   - "What was missing or wrong?"
5. **Price, 3 minutes.** "If we did the next assessment for one of your tasks, would you buy it for $49? Why, or why not?" Do not take money or offer a discount.
6. **Follow-up.** Ask whether you may check back in seven days, and ask about real behavior: "Did you do it? What happened?"

## Feedback sheet, one row per owner

| Column | What to write |
| --- | --- |
| Owner | A code, not a name |
| Segment | The trade |
| Task and current workaround | |
| What they already knew | |
| What the founder added | |
| Something new? | Yes or no, and what |
| Research saved | |
| Specific decision named? | Yes or no, and which |
| Would do tomorrow | |
| Missing or wrong | |
| $49 answer and reason | |
| Follow-up asked for at $49? | Yes or no |
| Step taken within 7 days? | Yes or no, and the evidence |
| Paid? | Always "not offered" in this round |
| Objections | In the owner's words |

Keep three things apart:
- what owners say they like;
- what they commit to: a follow-up date or a request at the stated price;
- what they actually do.

## Decision rule

These targets are directional only. They are not a significance test.

| Signal | Target |
| --- | --- |
| A specific new decision named | 3 of 5 |
| A verifiable step within 7 days | 2 of 5 |
| A follow-up requested at $49 | 2 of 5 |

Always report the raw counts and every objection.

- **All three targets met:** consider a supervised beta.
- **High interest but little action:** the advice is probably too generic or too large. Test a smaller, more concrete first step and a faster delivery before changing the price.
- **Low interest:** test another segment or another kind of task before building anything.

Whatever the founder added shows the value of a service, not of the software. Weigh it separately. These signals guide only the decision on a supervised beta.

## What each stage needs

| Stage | Material blockers |
| --- | --- |
| **Interviews, now** | Founder approval of the segment and the consent wording. A safe place for anonymous notes. Nothing technical |
| **Supervised beta** | Fix the release desk first. A second incident is lost when two dangers are noted together. A page can also be delivered twice, or left in an uncertain state, as the R3 review found |
| | A named risk reviewer for every page. The text check missed 14 of 16 new dangers |
| | Privacy terms for real owner data |
| | A pilot or interview result that justifies the beta |
| **Production release** | `verify-assessment-release.js` must exit 0. It does not today |
| | `commercial_ready` stays false until the owner approves |
| | No automated delivery until the defects above are fixed and reviewed |
| | Billing, deployment and outreach each need their own approval |

**The soonest step.** The founder picks the segment, approves the consent wording, and sends the invitation to five owners this week. This does not depend on the model pilot.
