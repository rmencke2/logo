# Assistant account check

> Do not start here. Use this part only if the sample shows that writing takes most of the time.

Google Gemini on Google Workspace Business Starter. Google is already on the stack, so the edition can be checked at no cost. It is not a recommendation. Open questions remain.

Restrictions: synthetic cases only; no customer data; no purchase or upgrade; no live use.

## What is known

- Can the product draft text? Documented. The Gemini app can create first drafts of emails. [A22]
- What does the plan include? Documented. The Gemini app is included as a core service with business and enterprise Workspace editions. [A23] Business Starter, Standard, and Plus have a 300-user maximum. [A24]
- Does this account have it? Unknown. The vendor is already on the stack. The edition and admin rights on this account were not stated.
- How is the data handled? Documented. Workspace customer data, including prompts, is not used to train models without permission. [A19] Gemini app history is saved for 18 months by default. An administrator can set 3, 18, or 36 months, or turn history off. [A20] Prompts are customer data under the Cloud Data Processing Addendum. [A21]
- Can access to other apps be turned off? Documented. Access from the Gemini app to Gmail, Drive, and Calendar is on by default. [A25] An administrator controls access to apps such as Gmail, Drive, and Calendar with the Workspace apps setting. [A26] Changing the setting needs the Gemini Settings administrator privilege. [A27] Gmail "Help me write" takes details from other emails and Drive files without being told to. It does not keep a drafting task to approved fields. [A28]
- Is live use approved? No. This report authorizes no purchase and no live use.

## Settings

- [ ] Record the current Google Workspace edition. A personal Google account does not qualify.
- [ ] In the Google Admin console open AI and agents, Settings, Gemini app. An administrator with the Gemini Settings privilege is needed.
- [ ] Under Apps, turn off Workspace apps for the pilot group. This access is on by default.
- [ ] Under Gemini conversation history, choose the retention period the data owner approves.
- [ ] Use the Gemini app with the work account. Do not use Help me write in Gmail for this pilot, because it takes details from other emails and Drive files.

## If you test Claude instead

This is a new vendor. List price $25 per user a month, billed monthly. 3 users: $75 a month before tax. Not a quote. The owner must approve any purchase.

- [ ] Create one Team organization with at least two members.
- [ ] Leave connectors off for the pilot group.
- [ ] Create one project that holds the drafting prompt and no customer files.

## If you test ChatGPT instead

This is a new vendor. List price $25 per user a month, billed monthly. 3 users: $75 a month before tax. Not a quote. The owner must approve any purchase.

- [ ] Choose the storage region when the workspace is created. It cannot be changed later.
- [ ] Leave connected apps off for the pilot group.
- [ ] Set the retention period the data owner approves.
- [ ] Create one project that holds the drafting prompt and no customer files.
