'use strict';

const { stripMapped, isValidIp } = (() => {
  const net = require('net');
  function stripMapped(ip) {
    const raw = String(ip || '').trim().replace(/^\[|\]$/g, '');
    const dotted = raw.match(/^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i);
    return dotted ? dotted[1] : raw;
  }
  function isValidIp(ip) {
    return net.isIP(stripMapped(ip)) !== 0;
  }
  return { stripMapped, isValidIp };
})();

function trustedProxies() {
  const raw = process.env.TRUSTED_PROXIES;
  if (raw == null || String(raw).trim() === '') {
    return new Set(['127.0.0.1', '::1']);
  }
  return new Set(
    String(raw)
      .split(',')
      .map((item) => stripMapped(item))
      .filter(Boolean),
  );
}

function getSubmitClientIp(req) {
  const socketIp = stripMapped(req?.socket?.remoteAddress || req?.connection?.remoteAddress || '');
  const trusted = trustedProxies();
  if (trusted.has(socketIp)) {
    const forwarded = String(req?.headers?.['x-forwarded-for'] || '')
      .split(',')
      .map((part) => stripMapped(part))
      .filter((part) => isValidIp(part));
    if (forwarded.length) return forwarded[0];
    const real = stripMapped(req?.headers?.['x-real-ip']);
    if (isValidIp(real)) return real;
  }
  if (isValidIp(socketIp)) return socketIp;
  return 'unknown';
}

function submitRateLimitKey({ ip, accountId } = {}) {
  if (accountId) return `account:${accountId}`;
  return `ip:${ip || 'unknown'}`;
}

module.exports = {
  getSubmitClientIp,
  submitRateLimitKey,
  trustedProxies,
};
