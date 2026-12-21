# Case 1: Redcedar Freight

Everything here is invented. The first part is what the owner told us. Two versions of advice follow, in random order.

## What the owner told us

- Business: Regional freight brokerage that coordinates pickup and delivery updates for shippers.
- People: 36. Region: US.
- Software: ShipStation, Gmail, Google Sheets
- Request: Three coordinators spend 9 hours a week in total answering shipment-status emails. Volume: about 180 status emails a month.
- Goal: Answer shipment status from the existing shipment record without sending automatically
- Must not happen: auto send, auto booking change

## Version A

**Advice.** Start with saved replies, not with an assistant. Each approved ShipStation status leads to one fixed sentence, so a saved reply gives the same wording at no software cost. Test an assistant only if staff still spend time adapting or translating replies. Time saved could be worth about $421 a month at the base assumption. That is capacity, not cash, and it has not been measured. Buy nothing now.

**First action.** Walk through ten past shipments in ShipStation and record where each fact is shown. Then put the approved status replies in a shared file and time ten messages. Record lookup, writing, and review separately.

**Steps**

1. Pilot user: Do the ShipStation lookup walkthrough on ten past shipments.
2. Workflow owner: Edit and approve the saved replies, and set how old a carrier event may be.
3. Pilot user: Time ten messages with the current method and ten with saved replies.
4. Owner: Decide whether an assistant is worth testing.
5. Account administrator: Only if the owner says yes: record the Google edition and who holds the assistant settings role.

**What supports it.** ShipStation shows the statuses used here. Google Gemini can draft text. The Gemini app is included as a core service with business and enterprise Workspace editions.

**When to stop or change course**

- Keep saved replies and stop there if they are as fast and as accurate as an assistant.
- Go to live assistant fields only if every synthetic case passes and the data owner approves the fields, retention, and settings.
- Stop if a reply states a fact that was not in the approved wording and the reviewer did not catch it.
- No purchase decision in this blueprint.

**Also considered.** Google Gemini on Google Workspace Business Starter. Google is already on the stack, so the edition can be checked at no cost. It is not a recommendation. Open questions remain. If that account cannot be used, Claude or ChatGPT have complete published terms at $75 a month for 3 users. That is a list price, not a recommendation.

**Money.** All of these: every synthetic case passes, the timed comparison favors the assistant, and the owner approves. At $75 a month for 3 users, an assistant must save about 0.9 minutes on every message beyond what a saved reply saves.

**Still unknown.** The account edition, administrator rights, and settings. The only retrieved price is for another region (EU). A price for US is needed. 5 of 6 lookup questions in ShipStation. How the time splits between lookup, writing, and review. No model was run on this prompt.

## Version B

**Advice.** Find the cause before choosing a fix. The request says how much time the work takes, not why. One short sample decides between 7 different first steps. So far the evidence points most to this: finding and matching the facts takes the time, or a few unusual status emails take most of the time. Do not start with saved replies or AI yet. Typing a short reply should take about 3 of the 13 minutes per status email, so writing is probably not the main cost. The sample tests this.

**First action.** Sample 30 status emails. Open the tracking link on one shipment for each carrier in use. Write down whether it shows a scan with a date and time zone. Take the last ten shipments that went wrong. See which of them the ShipStation filter would have shown before the customer wrote.

**Steps**

1. The person responsible for operations: Tag the last 30 finished status emails. Use an internal number only, with no customer details. Record: why the customer wrote; whether the same shipment had an earlier status email; what the customer had already been told or could already see; whether the reply settled the question; the carrier and the type of freight; the screen and the source of the latest event, with its date and time zone; whether a scan was missing, old, or in conflict.
2. The person responsible for operations: Time the next 30 status emails as they are handled. Record minutes for finding facts, producing the output, checking, correcting, and chasing other people. Past status emails cannot be timed afterwards.
3. The person responsible for operations: Compare the result with the table below and take the step it points to.

**What supports it.** Finding and matching the facts takes the time: The latest scan is on the carrier's page, not in ShipStation. Each answer needs at least two places. If typing is short, most of the time goes somewhere else. Finding facts is one place it can go. Against it: Experienced staff may already know where to look. A few unusual status emails take most of the time: ShipStation says some carriers do not update automatically, and it has its own label for a delivery exception. Those shipments need a person, whatever the reply says. Against it: The work may be spread evenly, with no small group to target.

**When to stop or change course**

- Stop at 30 status emails or after 2 weeks, whichever comes first. If no cause stands out, keep the current process.
- If most of it is avoidable status emails: Clearer shipment information before customers ask
- If most of it is finding facts: Use what the current software already offers
- If most of it is producing the output: Saved replies
- If most of it is checking and approval: Match the checking to the risk
- If most of it is corrections: Stop incomplete or wrong inputs at the start
- If most of it is chasing other people: One owner and one agreed time for answers
- If most of it is unusual status emails: A daily list of shipments that need attention

**Also considered.** A daily list of shipments that need attention. A coordinator works shipments with a missing, old, or conflicting scan before the customer asks. The list may miss cases or raise false alarms. The work may be spread evenly, with no small group to target.

**Money.** $0 of new software for the first step. Freeing 40% of the hours needs 5.2 minutes saved on every case, or 10.4 if only half can be helped.

**Still unknown.** How much of the work is finding facts, unusual status emails, avoidable status emails, checking and approval, corrections, chasing other people, producing the output. Nobody has measured it. Whether the filter covers each carrier and freight type in use, and what "need attention" includes. Whether the link works for every carrier in use. Whether customers already get a link, and whether it covers freight. Which of your tools already send customers a message about their shipment, at which stage, and whether those messages arrive. Check each one: ShipStation, Gmail, Google Sheets.
