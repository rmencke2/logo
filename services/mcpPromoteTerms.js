'use strict';

/**
 * Sponsored Placement advertising rules.
 * Buyers must accept before checkout and pay before we approve. A sponsor we refuse before it was shown gets the money back.
 * Influzer may remove live ads that break the rules and keep fees already paid for the period.
 */

const TERMS_VERSION = '2026-12-30';
const TERMS_PATH = '/mcp/promote/terms';

const ALLOWED = [
  'Any legitimate website, product or service that is useful to people who build with or use AI. It does not have to be an MCP server or a listing on Influzer',
  'Honest descriptions of what it does — no fake “SAFE”, “approved”, or handshake status claims',
  'Company or product names you have the right to promote',
  'A public HTTPS link that leads to what the ad describes',
];

const PROHIBITED = [
  {
    id: 'adult',
    label: 'Adult / sexual content',
    detail: 'Pornography, sexual services, dating-for-sex, or sexually explicit imagery or tools',
  },
  {
    id: 'gambling',
    label: 'Gambling & betting',
    detail: 'Casinos, sportsbooks, lottery, crypto gambling, or “get rich quick” wagering schemes',
  },
  {
    id: 'illegal',
    label: 'Illegal activity',
    detail: 'Anything illegal where Influzer operates or where the buyer targets users, including stolen goods and unlicensed substances',
  },
  {
    id: 'scam',
    label: 'Scams & fraud',
    detail: 'Phishing, fake credentials, pyramid / MLM schemes, investment scams, or deceptive “AI agent” monetization',
  },
  {
    id: 'malware',
    label: 'Malware & abuse',
    detail: 'Malware, credential theft, unauthorized access tools, spam infrastructure, or weaponized automation',
  },
  {
    id: 'hate',
    label: 'Hate & violence',
    detail: 'Hate speech, harassment, extremism, or promotion of violence against people or groups',
  },
  {
    id: 'weapons',
    label: 'Weapons & dual-use harm',
    detail: 'Firearms sales, explosives, or instructions primarily aimed at causing physical harm',
  },
  {
    id: 'misleading',
    label: 'Misleading ranking claims',
    detail: 'Implying Influzer certified, ranked, or handshaked the listing because of payment',
  },
  {
    id: 'impersonation',
    label: 'Impersonation',
    detail: 'Pretending to be another company, open-source project, or Influzer itself',
  },
];

const APPROVAL = [
  'You pay first. Then we check the ad and the page it links to. Nothing is shown before we approve it.',
  'If we refuse the ad before it was ever shown, we cancel the subscription and refund the full amount.',
  'We approve the exact name, line and link you send. If you want to change them later, ask us, and we check the new version.',
  'If what is behind the link changes into something these terms do not allow, we may remove the ad.',
];

const REMOVAL_RIGHTS = [
  'Influzer may pause or remove a live Sponsored placement at any time if it violates these terms, applicable law, or harms the directory’s users or reputation.',
  'If we remove a live placement for a policy violation, fees already paid for that billing period are non-refundable. We may also cancel the Stripe subscription and keep amounts already collected.',
  'We may keep a record of the violation and refuse future promotions from the same buyer or company.',
  'If Influzer removes a placement for our own convenience (not a policy violation), we will offer a pro-rated credit or refund for unused paid time.',
];

const WHERE = [
  'There are two slots. The ad is shown at the top of the homepage, /mcp, /webmcp and the handshake scoreboard, and in a small box on MCP server and WebMCP site pages. When both slots are sold, the two sponsors take turns in that box.',
  'Every ad has the label “Sponsored”, and links to other sites are marked as sponsored for search engines.',
  'An ad never changes a ranking, a score or verification, and is never part of an answer from our MCP server, plugins or tools.',
];

function getPromoteTerms() {
  return {
    version: TERMS_VERSION,
    path: TERMS_PATH,
    title: 'Sponsored Placement Terms',
    effective_date: TERMS_VERSION,
    summary:
      'Ads must be for legitimate websites, products or services that are useful to people who build with or use AI. We check each ad before it is shown. No porn, gambling, scams, malware, hate, or illegal offers. We can cancel violating ads and keep the money.',
    where: WHERE,
    approval: APPROVAL,
    allowed: ALLOWED,
    prohibited: PROHIBITED,
    removal_rights: REMOVAL_RIGHTS,
    contact: 'hello@influzer.ai',
    safety_badge: null,
  };
}

function hasAcceptedPromoteTerms(body) {
  const raw = body?.accept_terms ?? body?.acceptTerms ?? body?.terms;
  if (raw === true || raw === 1) return true;
  const value = String(raw || '')
    .trim()
    .toLowerCase();
  return value === '1' || value === 'true' || value === 'on' || value === 'yes';
}

module.exports = {
  TERMS_VERSION,
  TERMS_PATH,
  ALLOWED,
  APPROVAL,
  WHERE,
  PROHIBITED,
  REMOVAL_RIGHTS,
  getPromoteTerms,
  hasAcceptedPromoteTerms,
};
