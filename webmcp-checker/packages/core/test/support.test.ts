import http from 'node:http';
import net, { type AddressInfo } from 'node:net';
import { describe, expect, test } from 'vitest';
import { assertPublicName, check, isAllowed, isPrivateAddress, loadRuleset, parseTarget, readHtml, readOriginTrial, runBatch, startGuard, toCsvRow, toMarkdown, validateRuleset, type CheckResult } from '../src/index.ts';
import { fetchText } from '../src/net.ts';

describe('network guard', () => {
  test.each(['127.0.0.1', '10.1.2.3', '169.254.169.254', '192.168.1.1', '100.64.0.1', '0.0.0.0', '::1', '::', 'fe80::1', 'fd00::1', '::ffff:127.0.0.1', '::ffff:a9fe:a9fe', '64:ff9b::7f00:1', '2002:7f00:1::', 'junk'])('%s is private', (ip) => expect(isPrivateAddress(ip)).toBe(true));
  test.each(['8.8.8.8', '2606:4700::1111'])('%s is public', (ip) => expect(isPrivateAddress(ip)).toBe(false));
  test.each(['http://localhost/', 'http://2130706433/', 'http://0x7f.1/', 'http://[::1]/', 'http://foo.internal/', 'http://intranet/', 'http://127.0.0.1./'])('refuses %s', (u) => expect(() => assertPublicName(parseTarget(u))).toThrow());
  test.each(['ftp://x.com', 'file:///etc/passwd', 'https://a:b@x.com', 'javascript:alert(1)'])('rejects %s', (u) => expect(() => parseTarget(u)).toThrow());

  test('the proxy refuses private targets and counts them', async () => {
    let hits = 0;
    const server = http.createServer((_q, r) => { hits++; r.end('secret'); });
    await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
    const guard = await startGuard();
    const r = await fetchText(`http://127.0.0.1:${(server.address() as AddressInfo).port}/`, guard);
    expect([r.status, hits, guard.blocked()]).toEqual([403, 0, 1]);
    await expect(fetchText('https://169.254.169.254/', guard)).rejects.toThrow();
    await guard.close();
    server.close();
  });
  test.each(['HTTP/1.1 099 X\r\nContent-Length: 0\r\n\r\n', 'HTTP/1.1 200 OK\r\nTrailer: x\r\nContent-Length: 2\r\n\r\nok'])('survives a malformed response', async (raw) => {
    const server = net.createServer((s) => { s.on('error', () => {}); s.once('data', () => s.end(raw)); });
    await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
    const guard = await startGuard({ allowPrivate: true });
    const r = await fetchText(`http://127.0.0.1:${(server.address() as AddressInfo).port}/`, guard);
    expect([200, 502]).toContain(r.status);
    await guard.close();
    server.close();
  });
  test('check refuses local addresses by default', async () => {
    await expect(check('http://127.0.0.1:9/')).rejects.toMatchObject({ code: 'blocked-target' });
  });
});

describe('robots.txt', () => {
  const file = 'User-agent: *\nDisallow: /private\nAllow: /private/ok\nDisallow: /*.pdf$\n\nUser-agent: InfluzerWebMCPCheck\nDisallow: /named';
  test('uses the group that names us', () => { expect(isAllowed(file, '/named/x')).toBe(false); expect(isAllowed(file, '/private')).toBe(true); });
  test('longest rule wins', () => { expect(isAllowed(file, '/private/x', 'other')).toBe(false); expect(isAllowed(file, '/private/ok', 'other')).toBe(true); });
  test('wildcards and end anchors', () => { expect(isAllowed(file, '/a.pdf', 'other')).toBe(false); expect(isAllowed(file, '/a.pdf?x', 'other')).toBe(true); });
  test('an empty Disallow allows everything', () => expect(isAllowed('User-agent: *\nDisallow:', '/x')).toBe(true));
});

describe('origin trial tokens', () => {
  const token = (p: object) => { const j = Buffer.from(JSON.stringify(p)); const b = Buffer.alloc(69 + j.length); b[0] = 3; b.writeUInt32BE(j.length, 65); j.copy(b, 69); return b.toString('base64'); };
  const now = Date.parse('2027-01-01');
  const base = { origin: 'https://x.test:443', feature: 'WebMCP', expiry: now / 1000 + 100 };
  test('valid, expired, other site and other feature', () => {
    expect(readOriginTrial([token(base)], 'https://x.test/a', now).status).toBe('valid');
    expect(readOriginTrial([token({ ...base, expiry: 1 })], 'https://x.test/', now).status).toBe('expired');
    expect(readOriginTrial([token(base)], 'https://y.test/', now).status).toBe('none');
    expect(readOriginTrial([token({ ...base, isSubdomain: true })], 'https://a.x.test/', now).status).toBe('valid');
    expect(readOriginTrial([token({ ...base, feature: 'Other' }), 'garbage'], 'https://x.test/', now).status).toBe('none');
  });
});

test('reads scripts, import maps and form markup', () => {
  const p = readHtml('<base href="/b/"><script type="importmap">{"imports":{"x":"/x.js"}}</script><script src="a.js"></script><script type="application/json">{}</script>\n<script>1</script><template><script src="no.js"></script></template><form toolname="t"></form>', 'https://x.test/');
  expect(p.external).toEqual([{ url: 'https://x.test/b/a.js', kind: 'classic' }]);
  expect(p.importMap).toEqual({ x: '/x.js' });
  expect(p.inline[0]).toMatchObject({ code: '1', lineOffset: 1 });
  expect(p.signals[0]).toMatchObject({ type: 'declarative-form', attrs: { form: 't' } });
});

test('reads a page with very many siblings', () => expect(() => readHtml('<p>'.repeat(200_000), 'https://x.test/')).not.toThrow());

test('a broken ruleset is refused', () => {
  const r = structuredClone(loadRuleset());
  r.rules[0]!.match.signal = 'typo';
  expect(() => validateRuleset(r)).toThrow(/unknown signal/);
});

test('reports neutralize page content', () => {
  const r = { url: 'https://x.test/', checkedAt: 'now', chromeVersion: null, ruleset: { id: 'a', version: '1' }, modes: {}, m166: { ready: null, reason: '' }, toolCount: 1, legacyToolCount: null, tools: [{ name: '`<img src=x>\n# hi', description: '', inputSchema: null, agentVisible: true }], notes: [] } as unknown as CheckResult;
  expect(toMarkdown(r)).toContain("- `'<img src=x> # hi`");
  expect(toCsvRow({ url: '=HYPERLINK("x")', error: '' })).toMatch(/^"'=HYPERLINK\(""x""\)"/);
});

test('batch keeps order, limits concurrency and spaces out one host', async () => {
  let active = 0, peak = 0;
  const last = new Map<string, number>();
  const gaps: number[] = [];
  const out = await runBatch(['a1', 'a2', 'b1', 'c1', 'd1'], (x) => x[0]!, async (x) => {
    const prev = last.get(x[0]!);
    if (prev) gaps.push(Date.now() - prev);
    peak = Math.max(peak, ++active);
    await new Promise((r) => setTimeout(r, 20));
    active--;
    last.set(x[0]!, Date.now());
    return x.toUpperCase();
  }, { concurrency: 2, perHostDelayMs: 50 });
  expect(out).toEqual(['A1', 'A2', 'B1', 'C1', 'D1']);
  expect(peak).toBe(2);
  expect(gaps[0]).toBeGreaterThanOrEqual(45);
});
