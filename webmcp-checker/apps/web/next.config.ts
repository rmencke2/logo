import type { NextConfig } from 'next';

const api = process.env.API_URL ?? 'http://127.0.0.1:8787';
const dev = process.env.NODE_ENV === 'development';
const csp = ["default-src 'self'", `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ''}`, "style-src 'self' 'unsafe-inline'", "img-src 'self' data:", "connect-src 'self'", "frame-ancestors 'none'", "base-uri 'none'", "form-action 'self'"].join('; ');

const config: NextConfig = {
  poweredByHeader: false,
  rewrites: async () => [{ source: '/api/:path*', destination: `${api}/:path*` }],
  headers: async () => [{ source: '/((?!api/).*)', headers: [
    { key: 'content-security-policy', value: csp },
    { key: 'x-content-type-options', value: 'nosniff' },
    { key: 'referrer-policy', value: 'strict-origin-when-cross-origin' },
  ] }],
};
export default config;
