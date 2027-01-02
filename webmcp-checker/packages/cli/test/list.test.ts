import { expect, test } from 'vitest';
import { parseList } from '../src/list.ts';

test('CSV with a url column, quotes and duplicates', () => expect(parseList('\uFEFFname,url\r\n"A, B",https://a.test\r\nC,https://a.test\r\nD,b.test\r\n', 'x.csv')).toEqual(['https://a.test', 'b.test']));
test('CSV without a header', () => expect(parseList('a.test\nb.test', 'x.csv')).toEqual(['a.test', 'b.test']));
test('JSON strings and listing objects', () => expect(parseList('["a.test",{"domain":"b.test","url":"https://b.test/x"},{"domain":"c.test"}]', 'x.json')).toEqual(['a.test', 'https://b.test/x', 'c.test']));
