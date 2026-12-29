import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { pages } from './pages.ts';

export const DIST = fileURLToPath(new URL('./dist', import.meta.url));

export async function buildFixtures(): Promise<void> {
  const src = fileURLToPath(new URL('./src', import.meta.url));
  rmSync(DIST, { recursive: true, force: true });
  for (const [name, body] of Object.entries(pages)) {
    const script = `${src}/${name}.js`;
    for (const min of [false, true]) {
      const dir = `${DIST}/${name}${min ? '-min' : ''}`;
      mkdirSync(dir, { recursive: true });
      const has = existsSync(script);
      const tag = !has ? '' : min ? '<script src="./bundle.js"></script>' : `<script type="module" src="./${name}.js"></script>`;
      writeFileSync(`${dir}/index.html`, `<!doctype html>\n<html lang="en">\n<head><meta charset="utf-8"><title>${name}</title></head>\n<body>${body}${tag}</body>\n</html>\n`);
      if (!has) continue;
      if (min) await build({ entryPoints: [script], outfile: `${dir}/bundle.js`, bundle: true, minify: true, format: 'iife', legalComments: 'none', logLevel: 'error' });
      else { cpSync(script, `${dir}/${name}.js`); cpSync(`${src}/shared.js`, `${dir}/shared.js`); }
    }
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) { await buildFixtures(); console.log(`Built fixtures in ${DIST}`); }
