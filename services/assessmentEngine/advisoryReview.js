'use strict';

const { sourceClass } = require('./vendorIntelligence');

function reviewRecommendations(report) {
  const technical = String(report?.profile?.technical || 'unknown');
  const findings = [];
  for (const record of report?.recommendations || []) {
    findings.push({
      opportunity_id: record.opportunity_id,
      question: 'Is there a simpler path than a new product?',
      conclusion: record.path,
      stage: 'solution-selection',
      action: 'none',
      url: null,
    });
    if (record.path === 'mcp_agent') {
      findings.push({
        opportunity_id: record.opportunity_id,
        question: 'Can this team operate an agent connection?',
        conclusion: technical === 'none'
          ? 'No engineer is on the profile, so an agent connection is not the starting point.'
          : 'An agent connection stays unselected until scopes are documented and an owner can review them.',
        stage: 'solution-selection',
        action: 'withdraw_product',
        url: null,
      });
    }
    for (const product of record.new_software || []) {
      const kind = sourceClass({ url: product.url, evidence_status: 'fetched_page' });
      if (kind.roundup || kind.pricing) {
        findings.push({
          opportunity_id: record.opportunity_id,
          question: 'Does an official page show that this product performs the workflow?',
          conclusion: kind.pricing
            ? 'A pricing page is not evidence that the product performs the workflow.'
            : 'A blog or template article is not an official product source.',
          stage: 'research',
          action: 'withdraw_product',
          url: product.url,
        });
      }
    }
    if (!record.new_software?.length && !(record.comparison || []).some((item) => item.id === 'configure_existing')) {
      findings.push({
        opportunity_id: record.opportunity_id,
        question: 'Was the incumbent compared with the other realistic paths?',
        conclusion: 'The comparison was missing.',
        stage: 'solution-selection',
        action: 'none',
        url: null,
      });
    }
  }
  return findings;
}

function applyAdvisory(records, findings) {
  const withdrawals = new Set((findings || []).filter((item) => {
    if (item.action !== 'withdraw_product' || !item.url) return false;
    const kind = sourceClass({ url: item.url, evidence_status: 'fetched_page' });
    return kind.roundup || kind.pricing;
  }).map((item) => item.url));
  for (const record of records || []) {
    const before = (record.new_software || []).length;
    record.new_software = (record.new_software || []).filter((product) => !withdrawals.has(product.url));
    record.advisory_changed = false;
    if (before && !record.new_software.length && (record.path === 'specialized_app' || record.path === 'nocode')) {
      record.path = 'configure_existing';
      record.proposal_status = 'withdrawn';
      record.advisory_changed = true;
      record.unresolved = [...(record.unresolved || []), 'The advisory review withdrew the product because the page was not an official workflow source.'];
    }
    if ((findings || []).some((item) => item.opportunity_id === record.opportunity_id && item.action === 'withdraw_product' && item.url == null && record.path === 'mcp_agent')) {
      record.path = 'configure_existing';
      record.advisory_changed = true;
      record.unresolved = [...(record.unresolved || []), 'An agent connection was withdrawn until scopes are documented and an owner can review them.'];
    }
  }
  return records;
}

module.exports = { reviewRecommendations, applyAdvisory };
