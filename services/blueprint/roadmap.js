'use strict';

function fieldnoteRoadmap() {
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

function startDay(label) {
  const match = String(label || '').match(/(\d+)/);
  return match ? Number(match[1]) : 1;
}

function playbookMilestones(playbooks = {}) {
  const playbook = Object.values(playbooks || {}).find((item) => Array.isArray(item?.roadmap) && item.roadmap.length);
  return playbook?.roadmap || [];
}

function roadmap(profile, portfolioItems = [], playbooks = {}) {
  if (!profile || profile.id === 'fieldnote' || profile.company_name === 'Fieldnote') return fieldnoteRoadmap();
  const confirmed = (portfolioItems || []).filter((item) => item.kind === 'confirmed');
  const held = (portfolioItems || []).filter((item) => item.kind !== 'confirmed');
  const horizon = profile.horizon_days ?? 90;
  const milestones = playbookMilestones(playbooks);
  const bucket = { days_1_30: [], days_31_60: [], days_61_90: [] };
  for (const item of milestones) {
    const action = item.deliverable || item.focus || item.milestone || item.action;
    if (!action) continue;
    const start = startDay(item.days);
    const entry = { owner: 'Operator', action: `${item.days}: ${action}`, depends_on: [] };
    const endMatch = String(item.days || '').match(/(\d+)\D+(\d+)/);
    const end = endMatch ? Number(endMatch[2]) : start;
    if (end <= 30) bucket.days_1_30.push(entry);
    else if (end <= 60) bucket.days_31_60.push(entry);
    else bucket.days_61_90.push(entry);
  }
  if (!bucket.days_1_30.length) {
    bucket.days_1_30 = confirmed.map((item) => ({
      owner: 'Operator',
      action: `Run the ${item.id} dry run on synthetic or approved test records. Do not purchase software.`,
      depends_on: ['Plan and permission record'],
    }));
  }
  if (!bucket.days_31_60.length) {
    bucket.days_31_60 = horizon <= 30
      ? [{ owner: 'Owner', action: `The stated horizon is ${horizon} days. Do not extend the pilot past that window without a new owner decision.`, depends_on: ['Measurement sheets'] }]
      : confirmed.map((item) => ({
        owner: 'Operator',
        action: `If the dry run produced a reviewable result, test a restricted AI-assisted draft for ${item.id}. A person still performs the consequential action.`,
        depends_on: [`${item.id} dry run`],
      }));
  }
  if (!bucket.days_61_90.length) {
    bucket.days_61_90 = horizon <= 60
      ? [{ owner: 'Owner', action: `The stated horizon is ${horizon} days. Later expansion stays outside this blueprint unless the owner extends the horizon.`, depends_on: ['Owner decision'] }]
      : [
        { owner: 'Owner', action: 'Decide whether each pilot continues, stays manual, or stops. Compare measured time with the improved manual baseline.', depends_on: ['Measurement sheets'] },
        ...held.map((item) => ({
          owner: 'Owner',
          action: `Revisit ${item.id} only if the owner confirmed the workload.`,
          depends_on: ['Owner confirmation'],
        })),
      ];
  }
  return {
    immediate: [
      { owner: 'Owner', action: 'Record current plans, permissions, and software spend, or leave each fact unknown.', depends_on: [] },
      ...confirmed.map((item) => ({
        owner: 'Operator',
        action: `Time one normal ${item.id} case and keep the current human gate.`,
        depends_on: [],
      })),
      ...held.map((item) => ({
        owner: 'Owner',
        action: `Confirm whether ${item.id} is real work. Do not start that pilot yet.`,
        depends_on: [],
      })),
    ],
    days_1_30: bucket.days_1_30,
    days_31_60: bucket.days_31_60,
    days_61_90: bucket.days_61_90,
    dependencies: [
      'Dry run before any assisted experiment.',
      ...(held.length ? ['Held hypotheses stay behind customer confirmation.'] : []),
      'No purchase decision in this blueprint.',
    ],
    roles: [
      { role: 'Owner', work: 'Plan records, budget confirmation, and go/no-go.' },
      { role: 'Operator', work: 'Dry run, measurement, and the human gate.' },
    ],
    effort: 'Validation hours were not stated and are not invented. The confirmed operating hours remain the stated workloads.',
    success_criteria: [
      'The consequential action stays with a person.',
      'Forbidden actions stay forbidden.',
      'Measured time is compared with the improved manual baseline. Capacity is not treated as cash.',
    ],
    go_no_go: [
      ...confirmed.map((item) => `Go on ${item.id} only if the human gate and required permissions are shown.`),
      ...held.map((item) => `No-go on ${item.id} until the workload is confirmed.`),
      'No purchase decision in this blueprint.',
    ],
    horizon_days: profile.horizon_days ?? null,
  };
}

module.exports = { roadmap };
