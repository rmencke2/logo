# Response-generation prompt

Purpose: draft a support reply from approved articles only. A person sends every reply.

Use only the approved article text supplied with this ticket.
Do not include payment data, refunds, or account secrets.
If no approved article matches, return EXCEPTION and do not invent an answer.
Return a draft. Do not send.

Ticket: {{synthetic_ticket}}
Approved article: {{approved_article_or_none}}
