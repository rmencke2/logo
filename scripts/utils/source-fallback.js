/**
 * Keep a catalog source's previous listings when its fetch comes back empty or
 * far too short. Fetchers stop on the first error and return what they have,
 * so an outage looks like a source that lists nothing.
 */

const MIN_SOURCE_RATIO = 0.5;

/** CATALOG_ACCEPT_SOURCE_DROP=smithery,glama accepts a real drop for those sources. */
function acceptedDrops(env = process.env) {
  return new Set(
    String(env.CATALOG_ACCEPT_SOURCE_DROP || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  );
}

/**
 * @param {string} source value of server.source for this fetcher
 * @param {object[]} fetched rows from this run
 * @param {object[]} previousServers rows from the last written catalog
 * @returns {{ servers: object[], kept: number }} kept is the number of previous rows added
 */
function withSourceFallback(source, fetched, previousServers, { env = process.env } = {}) {
  const previous = (previousServers || []).filter((s) => s.source === source);
  if (!previous.length || fetched.length >= previous.length * MIN_SOURCE_RATIO) {
    return { servers: fetched, kept: 0 };
  }
  if (acceptedDrops(env).has(source)) return { servers: fetched, kept: 0 };

  // A row fetched now replaces its previous copy, unless only the previous copy has tools.
  const previousBySlug = new Map(previous.map((s) => [s.slug, s]));
  const rows = fetched.map((s) => {
    const old = previousBySlug.get(s.slug);
    previousBySlug.delete(s.slug);
    return old && old.tools?.length && !s.tools?.length ? old : s;
  });
  const kept = previousBySlug.size;
  // "::warning::" shows on the GitHub Actions run page.
  console.log(
    `::warning::Catalog source "${source}" returned ${fetched.length} listing(s), last run had ${previous.length}. ` +
      `Kept ${kept} previous listing(s). If the drop is real, run with CATALOG_ACCEPT_SOURCE_DROP=${source}.`,
  );
  return { servers: [...rows, ...previousBySlug.values()], kept };
}

module.exports = { MIN_SOURCE_RATIO, withSourceFallback };
