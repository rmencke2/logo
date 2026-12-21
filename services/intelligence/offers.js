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

const COMMITMENT = /\b(1|one|12)[- ]?(year|month)s?\b[^.]{0,12}\bcommitment|\b(annual|yearly)\b[^.]{0,12}\b(commitment|contract)/i;
const SEAT = /\b(users?|members?|seats?|person)\b/i;

function cadence(terms) {
  if (!/month|\/\s?mo\b/i.test(terms)) return null;
  if (/billed monthly/i.test(terms)) return 'monthly';
  return /billed (annually|yearly)|paid (yearly|annually)|annual billing/i.test(terms) ? 'annual' : 'monthly';
}

// Checks that one offer in the quotation states this exact amount, currency, billing period, commitment, and unit.
function offerProblem(claim, termTexts = []) {
  const offers = offersInText(claim.excerpt);
  const declared = [claim.amount, claim.promotion?.amount].filter((value) => value != null);
  const same = (offer) => offer.amount === claim.amount && offer.currency === claim.currency;
  if (!offers.some(same)) return `the excerpt does not state exactly ${claim.currency} ${claim.amount}`;
  if (claim.promotion && !offers.some((offer) => offer.amount === claim.promotion.amount && offer.currency === claim.currency)) return 'the excerpt does not state the promotional price';
  const known = (offer) => offer.currency === claim.currency && declared.includes(offer.amount);
  const problems = offers.map((offer, index) => {
    if (!same(offer)) return null;
    let at = index;
    while (at < offers.length && !cadence(offers[at].terms)) at += 1;
    if (at === offers.length) return 'no billing period is stated for this amount';
    // Amounts that share one set of terms belong to different offers unless they are declared as list price and promotion.
    let from = index;
    while (from > 0 && !cadence(offers[from - 1].terms)) from -= 1;
    if (offers.slice(from, at + 1).some((item) => !known(item))) return 'several amounts share these terms, so the offer is ambiguous';
    const terms = offers[at].terms;
    if (cadence(terms) !== claim.billing) return `the excerpt gives this amount for ${cadence(terms)} billing`;
    if (/\bper (workspace|account|organi[sz]ation|team|company)\b/i.test(terms) || !SEAT.test([claim.excerpt, ...termTexts].join(' '))) return 'the excerpt does not give a price per user';
    const committed = claim.billing === 'annual' || COMMITMENT.test([terms, ...termTexts].join(' '));
    if (committed !== (claim.commitment === 'annual')) return committed ? 'the commitment in the terms was left out' : 'no term states the commitment';
    return 'ok';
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
