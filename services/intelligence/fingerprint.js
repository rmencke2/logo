'use strict';

const crypto = require('crypto');

function normalizeText(text) {
  return String(text || '').replace(/\s+/g, ' ').trim();
}

function contentHash(text) {
  return crypto.createHash('sha256').update(normalizeText(text)).digest('hex');
}

function pageFingerprint(page) {
  return {
    url: page.url,
    content_hash: contentHash(page.text),
    etag: page.etag || null,
    last_modified: page.last_modified || null,
    retrieved_at: page.retrieved_at || null,
    bytes: page.bytes || Buffer.byteLength(String(page.text || ''), 'utf8'),
    role: page.role || null,
  };
}

function fingerprintPages(pages) {
  return (pages || []).map(pageFingerprint);
}

function diffFingerprints(previous, next) {
  const before = new Map((previous || []).map((item) => [item.url, item]));
  const after = new Map((next || []).map((item) => [item.url, item]));
  const unchanged = [];
  const changed = [];
  const added = [];
  const removed = [];
  for (const [url, item] of after) {
    const prior = before.get(url);
    if (!prior) added.push(item);
    else if (prior.content_hash === item.content_hash
      && (!item.etag || !prior.etag || prior.etag === item.etag)
      && (!item.last_modified || !prior.last_modified || prior.last_modified === item.last_modified)) {
      unchanged.push(item);
    } else {
      changed.push({ url, before: prior, after: item });
    }
  }
  for (const [url, item] of before) {
    if (!after.has(url)) removed.push(item);
  }
  return {
    unchanged,
    changed,
    added,
    removed,
    meaningful_change: changed.length + added.length + removed.length > 0,
  };
}

function sectionHashes(text, size = 800) {
  const source = normalizeText(text);
  const sections = [];
  for (let index = 0; index < source.length; index += size) {
    const slice = source.slice(index, index + size);
    sections.push({
      index: sections.length,
      start: index,
      hash: contentHash(slice),
      text: slice,
    });
  }
  return sections;
}

function changedSections(previousText, nextText, size = 800) {
  const before = sectionHashes(previousText, size);
  const after = sectionHashes(nextText, size);
  const beforeHashes = new Set(before.map((item) => item.hash));
  return after.filter((item) => !beforeHashes.has(item.hash));
}

module.exports = {
  normalizeText,
  contentHash,
  pageFingerprint,
  fingerprintPages,
  diffFingerprints,
  sectionHashes,
  changedSections,
};
