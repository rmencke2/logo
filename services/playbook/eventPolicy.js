'use strict';

// A carrier event may support a reply only when a person recorded where it came from and the owner set the limits.
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAY = 86400000;

// Accepts one full date and nothing else. "4 March", "03/04/2026", and "4 March 2026. Approved" are refused.
function parseEventDate(value) {
  const text = String(value ?? '').trim();
  const iso = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const dayFirst = text.match(/^(\d{1,2}) ([A-Za-z]+) (\d{4})$/);
  const monthFirst = text.match(/^([A-Za-z]+) (\d{1,2}),? (\d{4})$/);
  const month = (name) => MONTHS.findIndex((item) => item.toLowerCase() === name.toLowerCase() || item.slice(0, 3).toLowerCase() === name.toLowerCase()) + 1;
  const [year, monthNumber, day] = iso ? iso.slice(1).map(Number)
    : dayFirst ? [Number(dayFirst[3]), month(dayFirst[2]), Number(dayFirst[1])]
      : monthFirst ? [Number(monthFirst[3]), month(monthFirst[1]), Number(monthFirst[2])] : [];
  if (!year || !monthNumber) return null;
  const time = Date.UTC(year, monthNumber - 1, day);
  const date = new Date(time);
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== monthNumber - 1 || date.getUTCDate() !== day) return null;
  return { time, text: `${day} ${MONTHS[monthNumber - 1]} ${year}` };
}

function today(now, timeZone) {
  try {
    if (!timeZone) return null;
    return Date.parse(`${new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(now))}T00:00:00Z`);
  } catch {
    return null;
  }
}

// Returns the date to print, or the reason a person must handle the message.
function checkEvent(system, fields, { policy, now } = {}) {
  const stop = (reason) => ({ reason });
  const current = Number.isFinite(now) ? today(now, policy?.time_zone) : null;
  if (current == null) return stop('the owner has not set a time zone for carrier events');
  if (!(policy.max_event_age_days >= 0) || policy.max_event_age_days === null) return stop('the owner has not set an age limit for carrier events');
  if (!(policy.tested_carriers || []).length) return stop('no carrier has been tested on this account');
  if (!(system.event_sources || []).includes(fields.event_source)) return stop('the event source is missing or not approved');
  if (!policy.tested_carriers.includes(fields.carrier)) return stop('carrier not tested');
  if (!String(fields.event_date ?? '').trim()) return stop('event date is missing');
  const date = parseEventDate(fields.event_date);
  if (!date) return stop('event date is not one full date');
  const age = (current - date.time) / DAY;
  if (age < 0) return stop('event date is in the future');
  if (age > policy.max_event_age_days) return stop('old event');
  return { date: date.text };
}

module.exports = { parseEventDate, checkEvent };
