'use strict';

/**
 * schema.org documents that match the visible page.
 * Lists are capped so a catalog page does not ship a second copy of every record.
 */

const SITE = 'https://www.influzer.ai';

function absoluteUrl(url) {
  const value = String(url || '').trim();
  if (!value) return '';
  if (value.startsWith('http://') || value.startsWith('https://')) return value;
  if (value.startsWith('/')) return `${SITE}${value}`;
  return '';
}

function itemList(name, items) {
  const list = (items || [])
    .map((item) => ({
      name: String(item?.name || '').trim(),
      url: absoluteUrl(item?.url),
    }))
    .filter((item) => item.name && item.url)
    .slice(0, 100);
  if (!list.length) return null;
  return {
    '@type': 'ItemList',
    name,
    numberOfItems: list.length,
    itemListElement: list.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      url: item.url,
    })),
  };
}

function collectionPage({ url, name, description, items }) {
  const pageUrl = absoluteUrl(url);
  const graph = [
    {
      '@type': 'CollectionPage',
      '@id': `${pageUrl}#webpage`,
      url: pageUrl,
      name,
      description,
      isPartOf: { '@id': `${SITE}/#website` },
    },
  ];
  const list = itemList(name, items);
  if (list) graph.push({ ...list, '@id': `${pageUrl}#itemlist` });
  return { '@context': 'https://schema.org', '@graph': graph };
}

function webPage({ url, name, description, type = 'WebPage' }) {
  const pageUrl = absoluteUrl(url);
  return {
    '@context': 'https://schema.org',
    '@type': type,
    '@id': `${pageUrl}#webpage`,
    url: pageUrl,
    name,
    description,
    isPartOf: { '@id': `${SITE}/#website` },
    publisher: { '@id': `${SITE}/#organization` },
  };
}

function breadcrumb(crumbs) {
  const list = (crumbs || [])
    .map((crumb) => ({
      name: String(crumb?.name || '').trim(),
      url: absoluteUrl(crumb?.url),
    }))
    .filter((crumb) => crumb.name && crumb.url);
  if (list.length < 2) return null;
  return {
    '@type': 'BreadcrumbList',
    itemListElement: list.map((crumb, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: crumb.name,
      item: crumb.url,
    })),
  };
}

function webmcpSitePage({ site, pageUrl }) {
  const url = absoluteUrl(pageUrl);
  const tools = (site.tools || []).slice(0, 30);
  const graph = [
    {
      '@type': 'WebPage',
      '@id': `${url}#webpage`,
      url,
      name: site.name,
      description: String(site.description || '').trim(),
      isPartOf: { '@id': `${SITE}/#website` },
      about: site.canonical_url
        ? { '@type': 'WebSite', name: site.name, url: site.canonical_url }
        : undefined,
    },
  ];
  const crumbs = breadcrumb([
    { name: 'WebMCP', url: `${SITE}/webmcp` },
    { name: site.name, url },
  ]);
  if (crumbs) graph.push(crumbs);
  const list = itemList(
    `${site.name} tools`,
    tools.map((tool) => ({
      name: tool.name,
      url: `${url}?tool=${encodeURIComponent(tool.name)}`,
    })),
  );
  if (list) {
    list.numberOfItems = list.itemListElement.length;
    graph.push(list);
  }
  return { '@context': 'https://schema.org', '@graph': graph };
}

function mcpListingPage({ server, description }) {
  const url = `${SITE}/mcp/${server.slug}`;
  const toolNames = (server.tools || [])
    .map((tool) => (typeof tool === 'string' ? tool : tool?.name))
    .filter(Boolean)
    .slice(0, 24);
  const application = {
    '@type': 'SoftwareApplication',
    name: server.name,
    description,
    applicationCategory: 'DeveloperApplication',
    operatingSystem: server.transport === 'stdio' || server.transport === 'local' ? 'Desktop' : 'Web',
    url,
    featureList: toolNames,
  };
  if (server.category) application.applicationSubCategory = server.category;
  if (server.github_url) application.sameAs = server.github_url;
  if (server.docs_url) application.softwareHelp = { '@type': 'CreativeWork', url: server.docs_url };
  const graph = [
    application,
  ];
  const crumbs = breadcrumb([
    { name: 'MCP directory', url: `${SITE}/mcp` },
    { name: server.name, url },
  ]);
  if (crumbs) graph.unshift(crumbs);
  return { '@context': 'https://schema.org', '@graph': graph };
}

function discoverySetupPage({ pageUrl, name, description, clients }) {
  const url = absoluteUrl(pageUrl);
  const visible = (clients || [])[0];
  const graph = [
    {
      '@type': 'WebPage',
      '@id': `${url}#webpage`,
      url,
      name,
      description,
      isPartOf: { '@id': `${SITE}/#website` },
    },
  ];
  if (visible && Array.isArray(visible.steps) && visible.steps.length) {
    graph.push({
      '@type': 'HowTo',
      name: `Connect Influzer MCP Discovery in ${visible.name}`,
      description: visible.summary || description,
      step: visible.steps.map((text, index) => ({
        '@type': 'HowToStep',
        position: index + 1,
        text: String(text),
      })),
    });
  }
  return { '@context': 'https://schema.org', '@graph': graph };
}

module.exports = {
  SITE,
  absoluteUrl,
  collectionPage,
  webPage,
  webmcpSitePage,
  mcpListingPage,
  discoverySetupPage,
};
