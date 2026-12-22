'use strict';

// The public intake form: fields, server-side validation, and the values to show again after an error.
// It asks for no credentials, no uploads and no customer records. Contact details inside the free text are refused.

const FREQUENCIES = Object.freeze([
  ['daily', 'Every day'],
  ['weekly', 'A few times a week'],
  ['monthly', 'A few times a month'],
  ['irregular', 'Irregularly'],
]);
const TEAM_SIZES = Object.freeze([
  ['1', 'Just me'],
  ['2-5', '2 to 5 people'],
  ['6-15', '6 to 15 people'],
  ['16-50', '16 to 50 people'],
  ['51+', 'More than 50'],
]);

// name: [label for errors, required, most characters]
const TEXT_FIELDS = Object.freeze({
  business: ['what your business does', true, 300],
  task: ['the recurring task', true, 600],
  example: ['a recent example', true, 800],
  tools: ['current tools or workaround', false, 400],
  tried: ['what you have tried or already know', false, 600],
  decision: ['the decision you face', false, 400],
});

const EMAIL = /^[^\s@<>()",;:]{1,64}@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/;
// Contact details and links in the free text are refused so customer and staff details are not collected by accident.
const CONTACT = /[^\s@]+@[^\s@]+\.[a-z]{2,}|\bhttps?:\/\/|\bwww\.|(?:\+?\d[\s().-]?){9,}/i;

const clean = (value) => String(value ?? '').replace(/\r\n?/g, '\n').trim();

function formValues(body = {}) {
  const values = {};
  for (const name of Object.keys(TEXT_FIELDS)) values[name] = clean(body[name]).slice(0, 2000);
  values.team_size = clean(body.team_size).slice(0, 10);
  values.frequency = clean(body.frequency).slice(0, 20);
  values.hours_per_week = clean(body.hours_per_week).slice(0, 10);
  values.email = clean(body.email).slice(0, 300);
  values.followup = body.followup === 'yes' || body.followup === 'on' || body.followup === true;
  return values;
}

// Returns { ok, intake, errors }. `errors` maps a field to one sentence a visitor can act on.
function validateIntake(body = {}) {
  const values = formValues(body);
  const errors = {};
  for (const [name, [label, required, most]] of Object.entries(TEXT_FIELDS)) {
    const value = values[name];
    if (required && !value) errors[name] = `Please describe ${label}.`;
    else if (value.length > most) errors[name] = `Please shorten ${label} to ${most} characters or fewer.`;
    else if (value && CONTACT.test(value)) errors[name] = 'Please leave out email addresses, phone numbers and links.';
  }
  if (!FREQUENCIES.some(([key]) => key === values.frequency)) errors.frequency = 'Please choose how often the task happens.';
  if (values.team_size && !TEAM_SIZES.some(([key]) => key === values.team_size)) errors.team_size = 'Please choose a team size from the list.';
  let hours = null;
  if (values.hours_per_week) {
    hours = Number(values.hours_per_week);
    if (!Number.isFinite(hours) || hours <= 0 || hours > 80 || Math.round(hours * 2) !== hours * 2) { errors.hours_per_week = 'Please give the hours a week as a number from 0.5 to 80.'; hours = null; }
  }
  if (!EMAIL.test(values.email) || values.email.length > 200) errors.email = 'Please give an email address where the note can reach you.';
  if (Object.keys(errors).length) return { ok: false, errors, values };
  const intake = {
    business: values.business, team_size: values.team_size || null, task: values.task, example: values.example,
    frequency: values.frequency, hours_per_week: hours, tools: values.tools || null, tried: values.tried || null, decision: values.decision || null,
  };
  return { ok: true, intake, email: values.email.toLowerCase(), followup: values.followup, values };
}

module.exports = { FREQUENCIES, TEAM_SIZES, TEXT_FIELDS, validateIntake, formValues };
