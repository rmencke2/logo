import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Browser, computeExecutablePath, detectBrowserPlatform, install } from '@puppeteer/browsers';
import { CheckError } from './types.ts';

const cacheDir = () => process.env.WEBMCP_CHROME_CACHE ?? fileURLToPath(new URL('../../../.cache/chrome', import.meta.url));

/** `stable` and `canary` use the copy installed on this computer. A number uses Chrome for Testing. */
export function resolveChrome(version: string): { executablePath?: string; channel?: string } {
  if (version === 'stable') return { channel: 'chrome' };
  if (version === 'canary') return { channel: 'chrome-canary' };
  if (process.env.WEBMCP_CHROME_PATH) return { executablePath: process.env.WEBMCP_CHROME_PATH };
  if (!/^\d+\.\d+\.\d+\.\d+$/.test(version)) throw new CheckError('browser-failed', 'Use a full Chrome version such as 162.0.8243.0, or stable or canary.');
  for (const browser of [Browser.CHROMEHEADLESSSHELL, Browser.CHROME]) {
    const executablePath = computeExecutablePath({ browser, buildId: version, cacheDir: cacheDir() });
    if (existsSync(executablePath)) return { executablePath };
  }
  throw new CheckError('browser-failed', `Chrome ${version} is not installed. Run: pnpm chrome:install ${version}`);
}

export async function installChrome(version: string): Promise<string> {
  const platform = detectBrowserPlatform();
  if (!platform) throw new Error('Chrome for Testing has no build for this platform');
  const r = await install({ browser: Browser.CHROMEHEADLESSSHELL, buildId: version, cacheDir: cacheDir(), platform });
  return r.executablePath;
}
