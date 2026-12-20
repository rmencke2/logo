'use strict';

function roadmap() {
  return {
    immediate: [
      { owner: 'Support lead', action: 'Record the Intercom and Notion plans and time one normal reply draft.', depends_on: [] },
      { owner: 'Sales lead', action: 'Record the HubSpot plan and time one normal note rewrite.', depends_on: [] },
      { owner: 'Owner', action: 'Confirm whether anyone actually leaves Intercom to look up a Stripe plan. Do not start that lookup.', depends_on: [] },
    ],
    days_1_30: [
      { owner: 'Support lead', action: 'Run the support dry run in a test conversation. Copilot stays off. A person sends.', depends_on: ['Intercom plan recorded'] },
      { owner: 'Support lead', action: 'Build the approved article allowlist. Do not connect GitHub or the whole Notion workspace.', depends_on: ['Support dry run started'] },
      { owner: 'Sales lead', action: 'Run the synthetic note dry run and the documented HubSpot Save note path on a test record if authorized.', depends_on: ['HubSpot plan recorded'] },
      { owner: 'Engineer', action: 'Record account permissions. Do not enable a live connector.', depends_on: ['Plan records'] },
    ],
    days_31_60: [
      { owner: 'Support lead', action: 'If the dry run produced reviewable unsent drafts, test a restricted AI draft from approved sources. A person still sends.', depends_on: ['Allowlist', 'Human send shown'] },
      { owner: 'Sales lead', action: 'If seller save and permissions are shown, test a restricted note draft that cannot write to HubSpot.', depends_on: ['Seller-save path shown'] },
      { owner: 'Owner', action: 'Evaluate Copilot only if approved-source isolation and payment-data exclusion can be demonstrated.', depends_on: ['Support dry run'] },
    ],
    days_61_90: [
      { owner: 'Owner', action: 'Decide whether each pilot continues, stays manual, or stops. Compare measured time with the improved manual baseline.', depends_on: ['Measurement sheets'] },
      { owner: 'Owner', action: 'Revisit held meeting-note products only if HubSpot cannot produce a reviewable seller-saved note.', depends_on: ['HubSpot path result'] },
      { owner: 'Owner', action: 'Revisit billing lookup only if the owner confirmed the workload and payment data can stay out of prompts.', depends_on: ['Owner confirmation'] },
    ],
    dependencies: [
      'Support dry run before any Copilot experiment.',
      'Sales-note account check before any CRM drafting pilot.',
      'Billing lookup stays behind customer confirmation.',
      'No purchase decision in this blueprint.',
    ],
    roles: [
      { role: 'Support lead', work: 'Allowlist, dry run, drafting pilot, and send control.' },
      { role: 'Sales lead', work: 'Note baseline, seller-save control, and note-draft review.' },
      { role: 'Engineer', work: 'Account checks only. No live connector in the first pilots.' },
      { role: 'Owner', work: 'Plan records, budget confirmation, and go/no-go.' },
    ],
    effort: 'Validation hours were not stated and are not invented. The confirmed operating hours remain the support and sales workloads.',
    success_criteria: [
      'Support drafts stay unsent until a person acts.',
      'Sales notes stay unsaved until the seller acts.',
      'No refund, no payment data in prompts, and no automatic customer reply.',
      'Measured time is compared with the improved manual baseline. Capacity is not treated as cash.',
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
