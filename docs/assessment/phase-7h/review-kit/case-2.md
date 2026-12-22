# Case 2: Northline Goods

Everything here is invented. The first part is what the owner told us. Two versions of advice follow, in random order.

## What the owner told us

- Business: Online store with a small support team.
- People: 50. Region: EU. Data must stay in the EU.
- Software: Shopify, Klaviyo, Gmail, Google Sheet
- Request: Four support people spend 12 hours a week on order-status tickets. Volume: about 400 tickets a month.
- Goal: Answer order status without an agent that edits orders
- Must not happen: auto refund, auto order edit, auto send

## Version A

**Advice.** Find the cause before choosing a fix. The request says how much time the work takes, not why. One short sample decides between 7 different first steps. So far the evidence points most to this: the ticket did not have to arise. Do not start with saved replies or AI yet. Typing a short reply should take about 3 of the 7.8 minutes per ticket, so writing is probably not the main cost. The sample tests this.

**First action.** Sample 30 tickets. Open the customer's view of one partly shipped order and one late order: the last message sent and the order status page. Write down whether each one answers "where is it?" without contacting you. Have one person who answers messages find three orders by filter and by search. Write down the screens used.

**Steps**

1. The person responsible for support: Tag the last 30 finished tickets. Use an internal number only, with no customer details. Record: why the customer wrote; whether the same order had an earlier ticket; what the customer had already been told or could already see; whether the reply settled the question; the stage of the order: not shipped, partly shipped, fully shipped, or delivered.
2. The person responsible for support: Time the next 30 tickets as they are handled. Record minutes for finding facts, producing the output, checking, correcting, and chasing other people. Past tickets cannot be timed afterwards.
3. The person responsible for support: Compare the result with the table below and take the step it points to.

**What supports it.** The ticket did not have to arise: Shopify treats "fulfilled" and "delivered" as different things, and an order can be partly fulfilled. A customer who sees only part of that has a reason to write. Each ticket asks for a fact that a system already records. That makes it possible that some could be answered before anyone asks. Against it: Some tickets follow from real events that nobody can prevent. Finding and matching the facts takes the time: If typing is short, most of the time goes somewhere else. Finding facts is one place it can go. Against it: Experienced staff may already know where to look.

**When to stop or change course**

- Stop at 30 tickets or after 2 weeks, whichever comes first. If no cause stands out, keep the current process.
- If most of it is avoidable tickets: Clearer order information before customers ask
- If most of it is finding facts: Use what the current software already offers
- If most of it is producing the output: Saved replies
- If most of it is checking and approval: Match the checking to the risk
- If most of it is corrections: Stop incomplete or wrong inputs at the start
- If most of it is chasing other people: One owner and one agreed time for answers
- If most of it is unusual tickets: A daily list of the tickets that need attention

**Also considered.** Clearer order information before customers ask. Customers can see the status, or are told about it, before they write. People may ignore the information, or the tickets may follow from real problems. Some tickets follow from real events that nobody can prevent.

**Money.** $0 of new software for the first step. Freeing 40% of the hours needs 3.12 minutes saved on every case, or 6.24 if only half can be helped.

**Still unknown.** How much of the work is avoidable tickets, finding facts, checking and approval, corrections, chasing other people, unusual tickets, producing the output. Nobody has measured it. Which order messages are switched on, and what a customer with a split order sees. The settings on this account were not checked. Whether everyone who answers can open Orders. Which of your tools already send customers a message about their order, at which stage, and whether those messages arrive. Check each one: Shopify, Klaviyo, Gmail, Google Sheet.

## Version B

**Advice.** Start with saved replies, not with an assistant. Each approved Shopify status leads to one fixed sentence, so a saved reply gives the same wording at no software cost. Test an assistant only if staff still spend time adapting or translating replies. Time saved could be worth about $582 a month at the base assumption. That is capacity, not cash, and it has not been measured. Buy nothing now.

**First action.** Put the approved status replies in a shared file and time ten messages. Record lookup, writing, and review separately.

**Steps**

1. Pilot user: Confirm that the pilot staff can open the order in Shopify.
2. Workflow owner: Edit and approve the saved replies.
3. Pilot user: Time ten messages with the current method and ten with saved replies.
4. Owner: Decide whether an assistant is worth testing.
5. Account administrator: Only if the owner says yes: record the Google edition and who holds the assistant settings role.
6. Data owner: Get written answers to the EU residency questions.

**What supports it.** Shopify shows the statuses used here. Google Gemini can draft text. The Gemini app is included as a core service with business and enterprise Workspace editions.

**When to stop or change course**

- Keep saved replies and stop there if they are as fast and as accurate as an assistant.
- Go to live assistant fields only if every synthetic case passes and the data owner approves the fields, retention, and settings, and accepts the EU terms in writing.
- Stop if a reply states a fact that was not in the approved wording and the reviewer did not catch it.
- No purchase decision in this blueprint.

**Also considered.** Google Gemini on Google Workspace Business Standard. Google is already on the stack, so the edition can be checked at no cost. It is not a recommendation. Open questions remain. No option was shown to meet every residency requirement, so there is no fallback.

**Money.** All of these: every synthetic case passes, the data owner accepts written EU terms, the timed comparison favors the assistant, and the owner approves. No supported option has a comparable price for this customer, so a break-even time cannot be calculated yet.

**Still unknown.** The account edition, administrator rights, and settings. Not shown to meet EU residency. Documented for Europe: storage at rest. Still open: the region means only the required countries; processing; logs and cached content; backups; subprocessors; web search and connected services. 1 of 3 lookup questions in Shopify. How the time splits between lookup, writing, and review. No model was run on this prompt.
