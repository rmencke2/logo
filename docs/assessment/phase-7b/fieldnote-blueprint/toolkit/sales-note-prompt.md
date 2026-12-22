# Sales-note summarization prompt

Purpose: turn eligible conversation information into a structured CRM note draft. The seller reviews, corrects, and saves the note.

Use only the supplied conversation text.
Do not invent a company, contact, amount, date, commitment, or next step.
If a field is missing, write unknown.
Do not include payment data, refunds, or account secrets.
If the conversation asks for a refund or includes payment data, return EXCEPTION and do not draft a saveable note.
Return a draft. Do not save it to HubSpot.

Conversation: {{synthetic_conversation}}

Return:
- Company:
- Contact:
- Need:
- Objections or risks:
- Commitments actually stated:
- Next step:
- Unknowns:
