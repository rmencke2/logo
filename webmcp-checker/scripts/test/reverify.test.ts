import { expect, test } from 'vitest';
import { compare, parseListings, reportMarkdown, type SiteRecord } from '../reverify-lib.ts';

const rec = (over: Partial<SiteRecord> = {}): SiteRecord => ({ verdict: 'works', label: 'Works in Chrome 162', score: 100, toolCount: 1, tools: ['a'], m166: true, ruleset: '1', checkedAt: 't', ...over });
const sites = [{ domain: 'a.test', url: 'https://a.test/' }, { domain: 'b.test', url: 'https://b.test/' }, { domain: 'c.test', url: 'https://c.test/' }];

test('reports changes, keeps the last result of a failed site, and lists new sites', () => {
  const prev = { ranAt: 'before', sites: { 'https://a.test/': rec({ tools: ['a', 'b'], toolCount: 2 }), 'https://b.test/': rec() } };
  const { report, state } = compare(prev, sites, [rec({ verdict: 'breaks', label: 'Breaks in Chrome 162', tools: ['a'] }), { error: 'down', checkedAt: 't' }, rec()], 'now');
  expect(report.changed).toMatchObject([{ domain: 'a.test', reasons: ['Result: Works in Chrome 162 → Breaks in Chrome 162', 'Tools gone: b'] }]);
  expect([report.failed.length, report.added.length, report.unchanged]).toEqual([1, 1, 0]);
  expect(state.sites['https://b.test/']).toEqual(rec());
  expect(reportMarkdown(report)).toContain('Tools gone: b');
});
test('no change means no entry', () => expect(compare({ ranAt: 'x', sites: { 'https://a.test/': rec() } }, sites.slice(0, 1), [rec({ checkedAt: 'later' })], 'now').report).toMatchObject({ changed: [], unchanged: 1 }));
test('reads the export', () => {
  expect(parseListings('[{"domain":"a.test"},{"domain":"a.test","url":"https://a.test/"}]')).toEqual([{ domain: 'a.test', url: 'https://a.test/' }]);
  expect(() => parseListings('[{"url":"x"}]')).toThrow(/no domain/);
});
