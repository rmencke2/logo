'use strict';

function planFor(profile, opportunity, design, research) {
  const role = profile.technical === 'engineering'
    ? 'An engineer who can review access'
    : profile.technical === 'ops'
      ? 'The operations owner'
      : 'The person who does this work today';
  let horizon = Number(profile.horizon_days) > 0 ? Number(profile.horizon_days) : 30;
  if (opportunity.complexity === 'low' && design.recommended === 'configure_existing') horizon = Math.min(horizon, 14);
  if (design.recommended === 'mcp_agent') horizon = Math.min(horizon, 60);
  const allow = research.tool_policy.allow.map((item) => `${item.slug}.${item.name}`);
  const deny = research.tool_policy.deny.map((item) => `${item.slug}.${item.name}`);
  const steps = [
    `Write the rule: ${opportunity.human_gate}`,
    'Time one normal week before connecting a new tool.',
    design.blocker ? `Do not connect an agent yet. ${design.blocker}` : 'Connect only the read tools named in the allowlist.',
    'If a vendor price is required, open the pricing page and record the amount, the unit, and the date before a trial.',
  ];
  if (profile.technical === 'engineering') {
    steps.push('Open a ticket that lists the allowlist, the denylist, and a test that a denied tool is not granted.');
  }
  return {
    opportunity_id: opportunity.id,
    objective: opportunity.title,
    recommended: design.recommended,
    horizon_days: horizon,
    role,
    steps,
    acceptance: [
      'A person can finish one real item with the new step and undo it.',
      'No denied tool is available to the assistant.',
    ],
    rollback: 'Disconnect the tool or close the draft. The existing system remains the system of record.',
    prompt: [
      `Help with this workflow: ${opportunity.title}.`,
      `Allowed stored tools: ${allow.join(', ') || 'none'}.`,
      `Do not call: ${deny.join(', ') || 'any tool that writes, sends, deletes, or refunds'}.`,
      opportunity.human_gate,
      'Do not invent a price, a region, a certification, or a tool name that is not in the allowlist.',
    ].join('\n'),
  };
}

module.exports = { planFor };
