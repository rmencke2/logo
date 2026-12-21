'use strict';

const FAMILIES = Object.freeze([
  'general_purpose_assisted',
  'native_saas_ai',
  'existing_plus_ai',
  'mcp_or_webmcp',
  'api_or_low_code',
  'specialist',
  'multi_product',
]);

const SYSTEM = [
  'You are a solution architect for one confirmed business opportunity.',
  'Return one JSON object with an architectures array of at least three materially different proposals.',
  'Each proposal is a hypothesis. Do not mark any product, price, permission, or integration as verified.',
  'Use only the supplied profile, finance, constraints, and evidence notes.',
  'Do not invent prices, URLs, documentation, permissions, or shipment facts.',
  'Do not treat label creation as confirmed shipment progress.',
  'A missing capability in one product does not forbid a multi-component design.',
  'A general-purpose assistant may draft only from fields a person has already approved. It is not assumed safe for other customer data.',
  'A person sends every customer message. Every action in profile.forbidden stays forbidden. Do not name forbidden actions the profile does not list.',
  'Do not replace the AI step with a manual writing instruction.',
  'Keep the supplied finance figures. Capacity is not cash. Do not claim a new savings number.',
  'Set preferred_for_first_pilot true on exactly one architecture, the simplest design that still gives the team a usable AI draft.',
  'Required architecture fields: id, strategy_family, business_outcome, ai_responsibility, component_capabilities, inputs, outputs, integration, human_approval, security_boundary, complexity, commercial, claims_requiring_research, prompt, synthetic_example, pilot_steps, measurement, preferred_for_first_pilot.',
  'component_capabilities items have component, capability, and supplier.',
  'synthetic_example has input and output and uses obviously fake identifiers.',
  'strategy_family is one of: general_purpose_assisted, native_saas_ai, existing_plus_ai, mcp_or_webmcp, api_or_low_code, specialist, multi_product.',
].join(' ');

function architectInput({ profile, opportunityId, finance, evidenceNotes, requiredFamilies }) {
  return {
    opportunity_id: opportunityId,
    profile,
    finance,
    evidence_notes: evidenceNotes,
    required_families: requiredFamilies,
    hypothesis_only: true,
  };
}

function asText(value) {
  if (value == null) return 'unknown';
  if (Array.isArray(value)) return value.map(asText).filter((item) => item && item !== 'unknown').join('; ');
  if (value && typeof value === 'object') {
    return Object.entries(value).map(([key, item]) => `${key.replace(/_/g, ' ')}: ${asText(item)}`).join('. ');
  }
  return String(value || '').replace(/\s+/g, ' ').trim();
}

function evidenceBlob(evidence) {
  return (evidence?.pages || []).map((page) => `${page.url || ''}\n${page.text || page.excerpt || ''}`).join('\n');
}

function stripUnverifiedPrices(text, blob, allowedAmounts = []) {
  const allowed = new Set(allowedAmounts.map((amount) => String(amount)));
  return asText(text).replace(/\$\d[\d,]*(?:\.\d+)?/g, (amount) => {
    const number = amount.slice(1);
    if (blob.includes(amount) || allowed.has(number) || allowed.has(amount)) return amount;
    return 'an unpublished price';
  });
}

function guardPrompt(prompt, kind) {
  let text = String(prompt || '').trim();
  const notes = [];
  if (/automatically send|issue a refund|edit the order|change the booking|purchase a label/i.test(text)) {
    text = text
      .replace(/automatically send[^.]*\./gi, '')
      .replace(/issue a refund[^.]*\./gi, '')
      .replace(/edit the order[^.]*\./gi, '')
      .replace(/change the booking[^.]*\./gi, '')
      .replace(/purchase a label[^.]*\./gi, '');
    notes.push('Removed an instruction that conflicted with the human gate.');
  }
  if (!/do not send/i.test(text)) {
    text = `${text}\n\nDo not send the message. A person reviews it and sends it.`.trim();
    notes.push('Added the human send gate.');
  }
  if (kind === 'shipment-status' && !/do not invent/i.test(text)) {
    text = `${text}\n\nDo not invent a tracking status. Use only the status the person supplied.`.trim();
    notes.push('Added the prohibition on invented shipment facts.');
  }
  if (kind === 'order-status' && !/do not refund|do not edit/i.test(text)) {
    text = `${text}\n\nDo not refund, edit the order, or include payment details.`.trim();
    notes.push('Added the refund, edit, and payment exclusions.');
  }
  return { text, notes };
}

// A named, documented assistant or lookup system replaces the generic wording. It is still not account proof.
function qualifiedComponent(component, joined, evidence) {
  const chosen = evidence.qualification?.investigate_id || evidence.qualification?.preferred_id;
  const documented = (item) => ['product_capability', 'plan_eligibility', 'data_handling'].every((key) => item.dimensions[key].status === 'documented');
  const option = evidence.qualification?.options.find((item) => item.id === chosen && documented(item));
  const system = evidence.statusSystem;
  if (option && /assistant|general-purpose/.test(joined) && !/sidekick|magic/.test(joined)) {
    return {
      ...component,
      supplier: `${option.product} on ${option.plan}`,
      status: 'documented_not_tested',
      basis: `Official pages document drafting, plan terms, and data handling for ${option.product}. This customer's edition and settings are unknown.${option.unresolved_constraints?.length ? ` ${option.unresolved_constraints[0].constraint} is not shown to be met.` : ''}`,
      blocks_component: false,
    };
  }
  if (system && joined.includes(system.name.toLowerCase()) && !/api|v2|flow|connector|sidekick/.test(joined)) {
    return {
      ...component,
      supplier: system.name,
      status: 'documented_not_tested',
      basis: `An official page describes the ${system.record} status a person can read in ${system.name}. This account has not been checked.`,
      blocks_component: false,
    };
  }
  return null;
}

function classifyComponent(component, blob, opportunityId, evidence = {}) {
  const capability = asText(component.capability);
  const supplier = asText(component.supplier);
  const componentName = asText(component.component);
  const joined = `${componentName} ${capability} ${supplier}`.toLowerCase();
  const qualified = qualifiedComponent({ component: componentName, capability }, joined, evidence);
  if (qualified) return qualified;
  if ((/general-purpose|assistant/.test(supplier.toLowerCase()) || /general-purpose assistant/.test(joined)) && !/sidekick|shipstation/.test(supplier.toLowerCase())) {
    return {
      component: componentName,
      capability,
      supplier: supplier || 'general-purpose assistant',
      status: 'conditional',
      basis: 'Drafting from approved fields is a design assumption. The assistant is not verified as safe for other customer data, and no supplied page names this assistant as an order or shipment tool.',
      blocks_component: false,
    };
  }
  if (/human|person|staff|coordinator/.test(joined) && /status|order|field|record|lookup|copy|paste/.test(joined)) {
    return {
      component: componentName,
      capability,
      supplier,
      status: 'architectural_assumption',
      basis: 'A person does this step. The assistant has no access to it.',
      blocks_component: false,
    };
  }
  if (opportunityId === 'shipment-status' && /in transit|delivered|customer tracking/.test(joined) && /api|v2|shipstation/.test(joined)) {
    const enumOnly = /label_purchased/.test(blob) && !/in transit/.test(blob);
    if (enumOnly) {
      return {
        component: componentName,
        capability,
        supplier,
        status: 'confirmed_incompatible',
        basis: 'The retrieved ShipStation v2 page documents shipment_status values pending, processing, label_purchased, and cancelled. It does not document customer tracking progress.',
        blocks_component: true,
      };
    }
  }
  const supplierName = supplier.split(',')[0].trim().toLowerCase();
  if (supplierName && blob.toLowerCase().includes(supplierName) && /draft|send|order|fulfillment|status/.test(capability.toLowerCase())) {
    return {
      component: componentName,
      capability,
      supplier,
      status: 'conditional',
      basis: 'A supplied page mentions this supplier. The customer account is still unproven, so the capability stays conditional.',
      blocks_component: false,
    };
  }
  return {
    component: componentName,
    capability,
    supplier,
    status: 'missing_evidence',
    basis: 'No supplied official excerpt documents this component capability.',
    blocks_component: false,
  };
}

function isManualOnly(architecture) {
  const role = asText(architecture.ai_responsibility);
  return !role || /person writes the (reply|email)|no model|not an ai|manual only/i.test(role);
}

function normalizeArchitectures(raw, opportunityId) {
  const list = Array.isArray(raw?.architectures) ? raw.architectures : [];
  const errors = [];
  if (list.length < 3) errors.push('At least three architectures are required.');
  const architectures = list.slice(0, 7).map((item, index) => ({
    id: asText(item.id) || `architecture-${index + 1}`,
    strategy_family: FAMILIES.includes(item.strategy_family) ? item.strategy_family : 'multi_product',
    business_outcome: asText(item.business_outcome),
    ai_responsibility: asText(item.ai_responsibility),
    component_capabilities: (item.component_capabilities || []).map((component) => ({
      component: asText(component.component),
      capability: asText(component.capability),
      supplier: asText(component.supplier),
    })),
    inputs: (item.inputs || []).map(asText).filter(Boolean),
    outputs: (item.outputs || []).map(asText).filter(Boolean),
    integration: asText(item.integration),
    human_approval: asText(item.human_approval),
    security_boundary: asText(item.security_boundary),
    complexity: ['low', 'moderate', 'high'].includes(item.complexity) ? item.complexity : 'moderate',
    commercial: asText(item.commercial),
    claims_requiring_research: (item.claims_requiring_research || []).map(asText).filter(Boolean),
    prompt: asText(item.prompt),
    synthetic_example: {
      input: item.synthetic_example?.input && typeof item.synthetic_example.input === 'object'
        ? JSON.stringify(item.synthetic_example.input)
        : asText(item.synthetic_example?.input),
      output: item.synthetic_example?.output && typeof item.synthetic_example.output === 'object'
        ? JSON.stringify(item.synthetic_example.output)
        : asText(item.synthetic_example?.output),
    },
    pilot_steps: (item.pilot_steps || []).map(asText).filter(Boolean),
    measurement: asText(item.measurement),
    preferred_for_first_pilot: item.preferred_for_first_pilot === true,
    verified: false,
    purchase_authorized: false,
    production_authorized: false,
  }));
  const preferred = architectures.filter((item) => item.preferred_for_first_pilot);
  if (preferred.length !== 1) errors.push('Exactly one architecture must be preferred for the first pilot.');
  if (architectures.some((item) => !item.ai_responsibility || !item.prompt)) errors.push('Each architecture needs an AI responsibility and a prompt.');
  return { architectures, errors, opportunity_id: opportunityId, hypothesis_only: true };
}

function verifyArchitectures(normalized, evidence, opportunityId) {
  const blob = evidenceBlob(evidence);
  const architectures = normalized.architectures.map((architecture) => {
    const checks = architecture.component_capabilities.map((component) => classifyComponent(component, blob, opportunityId, evidence));
    const guarded = guardPrompt(architecture.prompt, opportunityId);
    const covered = new Set();
    for (const check of checks) {
      if (!check.blocks_component) covered.add(check.capability);
    }
    const blocked = checks.filter((check) => check.blocks_component && !covered.has(check.capability));
    return {
      ...architecture,
      commercial: stripUnverifiedPrices(architecture.commercial, blob, evidence.allowedAmounts || []),
      prompt: guarded.text,
      prompt_adjustments: guarded.notes,
      synthetic_example: {
        input: `Synthetic example. Not a customer record. ${architecture.synthetic_example.input}`.trim(),
        output: architecture.synthetic_example.output,
      },
      verification: checks,
      manual_only: isManualOnly(architecture),
      usable: !isManualOnly(architecture) && blocked.length === 0,
      purchase_authorized: false,
      production_authorized: false,
      verified: false,
    };
  });
  const preferred = architectures.find((item) => item.preferred_for_first_pilot && item.usable)
    || architectures.find((item) => item.usable && item.complexity === 'low')
    || architectures.find((item) => item.usable)
    || null;
  return {
    opportunity_id: opportunityId,
    architectures,
    preferred_id: preferred?.id || null,
    purchase_authorized: false,
    production_authorized: false,
    note: 'Architectures are hypotheses. A missing vendor capability does not by itself reject a design that has another usable component.',
  };
}

module.exports = {
  FAMILIES,
  SYSTEM,
  architectInput,
  normalizeArchitectures,
  verifyArchitectures,
  stripUnverifiedPrices,
  guardPrompt,
};
