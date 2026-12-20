'use strict';

function roadmap() {
  return {
    immediate: [
      'Support lead records the Intercom and Notion plans and times one normal reply draft.',
      'Sales lead records the HubSpot plan and times one normal note rewrite.',
      'Owner confirms whether anyone actually leaves Intercom to look up a Stripe plan. Do not start that lookup.',
    ],
    days_1_30: [
      'Run the saved support-drafts dry run in a test conversation. Copilot stays off. A person sends.',
      'Build the approved article allowlist. Do not connect GitHub or the whole Notion workspace.',
      'Measure draft time against the baseline. Buy nothing.',
    ],
    days_31_60: [
      'If the support dry run produced reviewable unsent drafts, continue a narrow support pilot.',
      'Validate HubSpot note permissions with synthetic notes. The seller saves every note.',
      'Stop sales-note work if the account path cannot keep a person on the save.',
    ],
    days_61_90: [
      'Decide whether the support pilot continues, stays manual, or stops.',
      'Decide whether sales notes have enough account evidence for a narrow pilot.',
      'Revisit billing lookup only if the owner confirmed the workload and payment data can stay out of prompts.',
    ],
    dependencies: [
      'Support pilot before any Copilot experiment.',
      'Sales-note account check before any CRM drafting pilot.',
      'Billing lookup stays behind customer confirmation.',
    ],
    roles: [
      { role: 'Support lead', work: 'Allowlist, dry run, and send control.' },
      { role: 'Sales lead', work: 'Note baseline and seller-save control.' },
      { role: 'Engineer', work: 'Account checks only. No live connector in the first pilots.' },
      { role: 'Owner', work: 'Plan records, budget confirmation, and go/no-go.' },
    ],
    effort: 'Validation hours were not stated and are not invented. The confirmed operating hours remain the support and sales workloads.',
    success_criteria: [
      'Support drafts stay unsent until a person acts.',
      'Sales notes stay unsaved until the seller acts.',
      'No refund, no payment data in prompts, and no automatic customer reply.',
      'Measured time is compared with the baseline. Capacity is not treated as cash.',
    ],
    go_no_go: [
      'Go on support only if a person can send and the allowlist holds.',
      'Go on sales notes only if HubSpot permissions and seller save are shown.',
      'No-go on billing lookup until the workload is confirmed.',
      'No purchase decision in this blueprint.',
    ],
  };
}

module.exports = { roadmap };
