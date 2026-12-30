'use strict';

/**
 * PM2 process file for production.
 * Start: pm2 start ecosystem.config.cjs
 * Restart: pm2 restart logo-generator --update-env
 */
module.exports = {
  apps: [
    {
      name: 'logo-generator',
      script: 'server.js',
      cwd: __dirname,
      instances: 1,
      exec_mode: 'fork',
      // The server has 2GB. The app uses about 640MB soon after starting, and a burst of page views took it past 800M
      // four times on 30 Dec 2026. Each restart is a short stretch of 502 errors.
      // Not higher: the nightly job skips itself below 600MB available, and Node's own heap limit here is about 1GB.
      max_memory_restart: process.env.PM2_MAX_MEMORY || '1000M',
      exp_backoff_restart_delay: 2000,
      max_restarts: 20,
      min_uptime: 10000,
      kill_timeout: 8000,
      env: {
        NODE_ENV: 'production',
        PORT: process.env.PORT || '4000',
        MCP_WARM_PROBE: process.env.MCP_WARM_PROBE || '0',
      },
    },
  ],
};
