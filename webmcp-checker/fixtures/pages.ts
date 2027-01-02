/** Page body for each fixture. Every fixture is served readable and as an esbuild bundle (`<name>-min`). */
export const pages: Record<string, string> = Object.fromEntries([
  'navigator-only', 'document-only', 'first-arg', 'second-arg', 'fallback-chain', 'naive-fallback', 'deprecated-names',
  'unregister-tool', 'duplicate', 'polyfill', 'no-webmcp',
  'shadow-form', 'undescribed', 'assigned-polyfill', 'compared-fallback', 'hostile-builtins',
].map((n) => [n, `<h1>${n}</h1>`]));
pages.delayed = '<h1>delayed</h1><div style="height:4000px"></div>';
pages.spa = '<h1>Home</h1><p><a href="/spa/about">About</a></p>';
/** No script: the form markup is the whole integration. */
pages.declarative = '<form toolname="search" tooldescription="Search the catalog" action="/submitted" method="post"><input name="q" toolparamdescription="Search words"><button>Go</button></form>';
