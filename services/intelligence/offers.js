'use strict';

// Reads amounts and seat limits out of a quotation. Anything that can be read two ways counts as unreadable.
const NUMBER = '\\d[\\d.,]*\\d|\\d';
const MARK = Object.freeze({ $: 'USD', '€': 'EUR', '£': 'GBP', USD: 'USD', EUR: 'EUR', GBP: 'GBP' });
const REGION_CURRENCY = Object.freeze({ US: ['USD'], EU: ['EUR'], GB: ['GBP'], UK: ['GBP'], '*': ['USD'] });

function parseNumber(raw, currency) {
  const text = String(raw);
  const comma = text.includes(',');
  const dot = text.includes('.');
  const grouped = (separator) => new RegExp(`^[1-9]\\d{0,2}(\\${separator}\\d{3})+$`).test(text);
  if (comma && dot) {
    const decimal = text.lastIndexOf(',') > text.lastIndexOf('.') ? ',' : '.';
    const [whole, fraction, extra] = text.split(decimal);
    const group = decimal === ',' ? '.' : ',';
    if (extra !== undefined || !new RegExp(`^\\d{1,3}(\\${group}\\d{3})+$`).test(whole)) return null;
    return Number(`${whole.split(group).join('')}.${fraction}`);
  }
  if (comma) {
    // 1,000 is one thousand in dollars. In euros it can also be one.
    if (grouped(',')) return currency === 'EUR' ? null : Number(text.split(',').join(''));
    return /^\d+,\d{1,2}$/.test(text) ? Number(text.replace(',', '.')) : null;
  }
  if (dot && grouped('.')) return null;
  return /^\d+(\.\d+)?$/.test(text) ? Number(text) : null;
}

function numbersInText(text) {
  return [...String(text || '').matchAll(new RegExp(`(?<![\\d.,])(${NUMBER})(?!\\s?[kKmM]\\b)`, 'g'))].map((match) => parseNumber(match[1])).filter((value) => value != null);
}

// Every price in the text, with the words that follow it up to the next price.
function offersInText(text) {
  const source = String(text || '');
  const pattern = new RegExp(`([A-Z]{1,3})?([$€£])\\s?(${NUMBER})(\\s?[kKmM]\\b)?|\\b(USD|EUR|GBP)\\s?(${NUMBER})(\\s?[kKmM]\\b)?|(${NUMBER})\\s?(€|£|USD\\b|EUR\\b|GBP\\b)`, 'g');
  const found = [...source.matchAll(pattern)].map((match) => {
    const currency = match[1] && match[1] !== 'US' ? null : MARK[match[2] || match[5] || match[9]];
    const amount = match[4] || match[7] ? null : parseNumber(match[3] || match[6] || match[8], currency);
    return { amount, currency, start: match.index, end: match.index + match[0].length };
  });
  return found.map((offer, index) => ({ ...offer, terms: source.slice(offer.end, found[index + 1]?.start ?? source.length) }));
}

const PER_SEAT = /\b(per|each|every|a)\s+(user|seat|member|person)\b|\/\s?(user|seat|member|person)\b|\b(users?|seats?|members?)\s?\/\s?mo|\bseat\s*$/i;
const COMMITMENT = /\b(1|one|12|twelve)[- ]?(year|month)s?\b[^.]{0,12}\b(commitment|contract|term)|\b(annual|yearly)\b[^.]{0,12}\b(commitment|contract|term)|\b(minimum|initial) (term|period|contract)\b|\bcommitment (is )?required/i;
const NO_COMMITMENT = /\b(no|without( an?| any)?)\s+(annual |yearly |long-term |minimum )?(commitment|contract|term)\b/gi;
const PROMOTIONAL = /\b(new|first-time) (customers?|subscribers?|users?)\b|\bfirst (\d+|one|two|three|six|few) (months?|years?)\b|\bintroductory\b|\blimited[- ]time\b|\bpromotional?\b|\btrial price\b/i;
const TIERS = 'free|basic|starter|essentials?|standard|plus|pro|professional|premium|team|business|growth|scale|advanced|enterprise|ultimate|max|personal|individual';
const LABEL = new RegExp(`\\b(${TIERS})\\b[\\s:–-]*(?:(?:plan|seat|is|costs?|at)[\\s:–-]*)*$`, 'i');
const PLACES = Object.freeze({
  US: /\bU\.?S\.?(A\.?)?(?![a-z])|\bUnited States\b/, CA: /\bCanad(a|ian)\b/i, GB: /\bU\.?K\.?(?![a-z])|\bUnited Kingdom\b|\bGreat Britain\b/, EU: /\bE\.?U\.?(?![a-z])|\bEuropean (Union|Economic Area)\b|\bEEA\b/, AU: /\bAustralia\b/i, IN: /\bIndia\b/i,
});
const EXCLUDED_PLACE = /\bnot (available|offered|valid|sold)\b|\bexclud(es|ing)\b|\bexcept\b/i;
const LIMITED_PLACE = /\bonly\b|\bexclusively\b|\b(for|to) (customers|residents|accounts|businesses|companies) in\b|\brestricted to\b/i;

function cadence(terms) {
  if (!/month|\/\s?mo\b/i.test(terms)) return null;
  if (/billed monthly/i.test(terms)) return 'monthly';
  return /billed (annually|yearly)|paid (yearly|annually)|annual billing/i.test(terms) ? 'annual' : 'monthly';
}

const sentenceEnd = (text) => { const match = [...text.matchAll(/[.;!?](?=\s)|\n/g)].pop(); return match ? match.index + 1 : 0; };

// Splits a quotation into offers. Each keeps the words that lead into its amount, its own sentence, and what follows.
// Complete sentences before the first amount apply to every offer.
function scopedOffers(text) {
  const source = String(text || '');
  const offers = offersInText(source);
  const opening = source.slice(0, offers[0]?.start ?? source.length);
  const cut = sentenceEnd(opening);
  const shared = opening.slice(0, cut);
  const closing = offers.at(-1)?.terms || '';
  const closingFirst = closing.search(/[.;!?](?=\s)|\n/);
  const after = closingFirst < 0 ? '' : closing.slice(closingFirst + 1);
  return offers.map((offer, index) => {
    const before = index ? offers[index - 1].terms : opening.slice(cut);
    // Without a sentence break, the words in between belong to the earlier amount.
    const lead = !index ? before : sentenceEnd(before) ? before.slice(sentenceEnd(before)) : '';
    const isLast = index === offers.length - 1;
    const whole = isLast ? offer.terms : offer.terms.slice(0, sentenceEnd(offer.terms) || undefined);
    const end = whole.search(/[.;!?](?=\s)|\n/);
    return { ...offer, lead, own: end < 0 ? whole : whole.slice(0, end + 1), late: `${end < 0 ? '' : whole.slice(end + 1)} ${after}`, shared, label: (before.match(LABEL) || [])[1]?.toLowerCase() || null };
  });
}

// A limit on where the offer applies must name the claimed region. A place that is not recognized counts against it.
function placeProblem(text, region) {
  for (const sentence of String(text).split(/(?<=[.;!?])\s+|\n/)) {
    const excluded = EXCLUDED_PLACE.test(sentence);
    if (!excluded && !LIMITED_PLACE.test(sentence)) continue;
    const places = Object.keys(PLACES).filter((id) => PLACES[id].test(sentence));
    const wanted = region === 'UK' ? 'GB' : region;
    if (excluded ? !places.length || wanted === '*' || places.includes(wanted) : !places.includes(wanted)) return 'the offer is limited to a place or group that does not match the claim';
  }
  return null;
}

// Checks that one offer in the quotation states this exact amount, currency, unit, billing period, commitment, plan, and place.
// A term is taken only from that offer, from a sentence that covers every offer, or from a cited term.
function offerProblem(claim, termTexts = [], plan = {}) {
  const offers = scopedOffers(claim.excerpt);
  const declared = [claim.amount, claim.promotion?.amount].filter((value) => value != null);
  const same = (offer) => offer.amount === claim.amount && offer.currency === claim.currency;
  if (!offers.some(same)) return `the excerpt does not state exactly ${claim.currency} ${claim.amount}`;
  if (claim.promotion && !offers.some((offer) => offer.amount === claim.promotion.amount && offer.currency === claim.currency)) return 'the excerpt does not state the promotional price';
  const known = (offer) => offer.currency === claim.currency && declared.includes(offer.amount);
  const cited = termTexts.join(' ');
  const planWords = String(claim.subject_id || '').toLowerCase().split(/[^a-z0-9]+/);
  const problems = offers.map((offer, index) => {
    if (!same(offer)) return null;
    if (offer.label && !planWords.includes(offer.label)) return `the amount belongs to a plan named ${offer.label}`;
    if (/\b(starting (from|at)|from|as low as)\s*$/i.test(offer.lead)) return 'the excerpt gives a starting price, not the price';
    // Amounts that share one set of terms belong to different offers unless they are declared as list price and promotion.
    let at = index;
    while (at < offers.length && !cadence(`${offers[at].lead} ${offers[at].own}`)) at += 1;
    const ownCadence = cadence(`${offer.lead} ${offer.own}`) || cadence(offer.shared);
    if (!ownCadence && at === offers.length) return 'no billing period is stated for this amount';
    let from = index;
    while (from > 0 && !cadence(offers[from - 1].own) && !cadence(offer.shared)) from -= 1;
    const until = ownCadence ? index : at;
    if (offers.slice(from, until + 1).some((item) => !known(item))) return 'several amounts share these terms, so the offer is ambiguous';
    const source = offers[until];
    const billing = ownCadence || cadence(source.own);
    if (billing !== claim.billing) return `the excerpt gives this amount for ${billing} billing`;
    const heading = !offer.label || offer.label === offers[0].label ? offers[0].lead : '';
    const favorable = [offer.lead, offer.own, source.own, offer.shared, heading];
    if (/\bper (workspace|account|organi[sz]ation|team|company)\b/i.test(favorable.join(' '))) return 'the excerpt does not give a price per user';
    if (![...favorable, ...termTexts].some((text) => PER_SEAT.test(text))) return 'the excerpt does not give a price per user';
    // Anything that limits the offer counts, even when it is not certain which amount it belongs to.
    const limits = [offer.shared, offers[0].lead, offer.lead, offer.own, source.own, offer.late].join(' ');
    const committed = claim.billing === 'annual' || COMMITMENT.test(`${limits} ${cited}`.replace(NO_COMMITMENT, ' '));
    if (committed !== (claim.commitment === 'annual')) return committed ? 'the commitment in the terms was left out' : 'no term states the commitment';
    if (!claim.promotion && PROMOTIONAL.test(limits)) return 'the excerpt gives a promotional price that is not declared';
    const seats = seatBounds(limits);
    if (seats.max.some((value) => value == null || value < (plan.seats?.max ?? Infinity)) || seats.min.some((value) => value == null || value > (plan.seats?.min ?? 1))) return 'the price applies only to some team sizes, and the plan record does not say so';
    return placeProblem(`${limits} ${cited}`, claim.price_region) || 'ok';
  }).filter(Boolean);
  if (problems.includes('ok')) {
    const currencies = REGION_CURRENCY[claim.price_region];
    if (currencies && !currencies.includes(claim.currency)) return `${claim.currency} is not shown to be the currency for ${claim.price_region}`;
    return null;
  }
  return problems[0];
}

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
function statesDate(iso, text) {
  const [year, month, day] = String(iso).split('-').map(Number);
  if (!MONTHS[month - 1]) return false;
  const name = MONTHS[month - 1];
  const source = String(text || '').toLowerCase();
  return source.includes(iso) || new RegExp(`\\b${name} ${day},? ${year}\\b|\\b${day} ${name} ${year}\\b`).test(source);
}

const WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const COUNT = '(\\d[\\d,]*|one|two|three|four|five|six|seven|eight|nine|ten)';
const UNIT = '(?:\\w+ ){0,4}?(?:users?|seats?|members?|people|employees)';
const count = (raw) => WORDS[raw.toLowerCase()] ?? parseNumber(raw);

function seatBounds(text) {
  const read = (pattern, group = 1) => [...String(text || '').matchAll(new RegExp(pattern, 'gi'))].map((match) => count(match[group]));
  const range = `\\b${COUNT}\\s?[–-]\\s?${COUNT} ${UNIT}`;
  return {
    min: [...read(`\\b(?:minimum of|at least|with) ${COUNT} ${UNIT}`), ...read(range, 1)],
    max: [...read(`\\b(?:up to|maximum of|no more than|at most) ${COUNT} ${UNIT}`), ...read(range, 2)],
  };
}

module.exports = { parseNumber, numbersInText, offersInText, offerProblem, statesDate, seatBounds };
