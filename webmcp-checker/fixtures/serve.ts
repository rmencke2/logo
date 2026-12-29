import { readFile } from 'node:fs/promises';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildFixtures, DIST } from './build.ts';

const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8' };

export interface FixtureServer { url: string; requests: string[]; close: () => Promise<void> }

export async function serveFixtures(port = 0): Promise<FixtureServer> {
  await buildFixtures();
  const requests: string[] = [];
  const server = http.createServer((req, res) => {
    void (async () => {
      const path = new URL(req.url ?? '/', 'http://x').pathname;
      requests.push(`${req.method} ${path}`);
      if (path === '/robots.txt') { res.setHeader('content-type', 'text/plain'); res.end('User-agent: *\nDisallow: /blocked/\n'); return; }
      if (path === '/redirect-to-metadata') { res.writeHead(302, { location: 'http://169.254.169.254/latest/meta-data/' }); res.end(); return; }
      const file = join(DIST, normalize(path));
      if (!file.startsWith(DIST)) throw new Error('outside');
      const body = await readFile(extname(file) ? file : join(file, 'index.html'));
      res.setHeader('content-type', TYPES[extname(file) || '.html'] ?? 'application/octet-stream');
      res.end(body);
    })().catch(() => { res.writeHead(404); res.end('Not found'); });
  });
  await new Promise<void>((ok) => server.listen(port, '127.0.0.1', ok));
  return { url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, requests, close: () => new Promise((ok) => { server.closeAllConnections(); server.close(() => ok()); }) };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(`Fixtures at ${(await serveFixtures(Number(process.env.PORT ?? 4173))).url}/first-arg/`);
