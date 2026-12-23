'use strict';

// Emails the founder when a new assessment request arrives.
// The alert carries the reference, the queue size and a link to the founder page. It holds none of the customer's
// answers and not their email address: those stay in the database and are read behind the admin login.
// It never blocks or fails a submission: the caller does not wait for it, and every failure is caught here.
const DEFAULT_BASE_URL = 'https://www.influzer.ai';

function recipient(env = process.env) {
  // Same fallback as the site's other founder alerts (emailService.js, MCP submissions).
  return env.BUSINESS_ASSESSMENT_NOTIFY_EMAIL || env.MCP_SUBMISSION_EMAIL || 'mencke@gmail.com';
}

function buildAlert({ reference, open, maxOpen }, env = process.env) {
  const base = String(env.BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, '');
  const link = `${base}/admin/assessments/${encodeURIComponent(reference)}`;
  const queue = Number.isInteger(open) && Number.isInteger(maxOpen) ? `${open} of ${maxOpen} places are now in use.` : '';
  const text = [
    `A new business assessment request (${reference}) has arrived.`,
    queue,
    '',
    `Read it and reply: ${link}`,
    '',
    'The answers are not included in this email. Open the link and sign in to read them.',
  ].filter((line, i, all) => line !== '' || all[i - 1] !== '').join('\n');
  const html = `<!DOCTYPE html><html><body style="font-family:Arial,sans-serif;line-height:1.5;color:#222;">
<p>A new business assessment request (<strong>${reference}</strong>) has arrived.${queue ? ` ${queue}` : ''}</p>
<p><a href="${link}" style="display:inline-block;padding:10px 16px;background:#111;color:#fff;border-radius:6px;text-decoration:none;">Open the request</a></p>
<p style="color:#666;font-size:13px;">The answers are not included in this email. Open the link and sign in to read them.</p>
</body></html>`;
  return { subject: `New assessment request ${reference}`, text, html, link };
}

async function notifyNewRequest(details, { env = process.env, mailer } = {}) {
  if (!/^BA-[0-9A-F]{8}$/.test(String(details?.reference || ''))) return { sent: false, reason: 'bad_reference' };
  try {
    const mail = mailer || require('../../emailService');
    if (!mail.isEmailConfigured()) {
      console.error('business assessment alert not sent: email is not configured on the server');
      return { sent: false, reason: 'not_configured' };
    }
    const alert = buildAlert(details, env);
    await mail.deliverEmail({ from: mail.getFromAddress(), to: recipient(env), subject: alert.subject, text: alert.text, html: alert.html });
    return { sent: true };
  } catch (err) {
    console.error('business assessment alert failed');
    return { sent: false, reason: 'failed' };
  }
}

module.exports = { notifyNewRequest, buildAlert, recipient };
