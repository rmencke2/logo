'use strict';

function escapeHtml(value) {
  return String(value || '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
}

function wrapLabel(label, width, maxLines) {
  const words = String(label || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let current = '';
  for (const word of words) {
    if (word.length > width) {
      if (current) lines.push(current);
      for (let index = 0; index < word.length; index += width) lines.push(word.slice(index, index + width));
      current = '';
      continue;
    }
    const next = current ? `${current} ${word}` : word;
    if (next.length > width && current) {
      lines.push(current);
      current = word;
    } else {
      current = next;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, maxLines);
}

function textBlock(lines, x, y, size, fill) {
  return lines.map((line, index) => (
    `<text x="${x}" y="${y + index * (size + 2)}" font-size="${size}" font-family="sans-serif" fill="${fill}">${escapeHtml(line)}</text>`
  )).join('');
}

function renderSlice(graph, nodes, edges, continued) {
  const width = 760;
  const boxWidth = 700;
  const boxHeight = 64;
  const row = 96;
  const height = 24 + Math.max(nodes.length, 1) * row;
  const marker = `arrow-${String(graph.id || 'flow').replace(/[^a-z0-9-]/gi, '')}${continued ? '-next' : ''}`;
  const positions = new Map();
  nodes.forEach((node, index) => {
    positions.set(node.id, { x: 24, y: 12 + index * row });
  });
  const indexOf = new Map(nodes.map((node, index) => [node.id, index]));
  const paths = edges.map((edge) => {
    const from = positions.get(edge.from);
    const to = positions.get(edge.to);
    const fromIndex = indexOf.get(edge.from);
    const toIndex = indexOf.get(edge.to);
    if (!from || !to || toIndex !== fromIndex + 1) return '';
    const label = textBlock(wrapLabel(edge.when || '', 52, 2), 220, from.y + boxHeight + 14, 11, '#44403c');
    return `<line x1="374" y1="${from.y + boxHeight}" x2="374" y2="${to.y}" stroke="#C65D3B" stroke-width="1.6" marker-end="url(#${marker})"/>${label}`;
  }).join('');
  const boxes = nodes.map((node) => {
    const point = positions.get(node.id);
    const lines = wrapLabel(node.label, 78, 2);
    return `<rect x="${point.x}" y="${point.y}" width="${boxWidth}" height="${boxHeight}" rx="6" fill="#fffdf9" stroke="#C65D3B"/><text x="${point.x + 12}" y="${point.y + 16}" font-size="10" font-family="sans-serif" fill="#C65D3B">${escapeHtml(node.role)}</text>${textBlock(lines, point.x + 12, point.y + 34, 12, '#1c1917')}`;
  }).join('');
  const label = `${graph.id || 'Workflow'}${continued}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" role="img" aria-label="${escapeHtml(label)}" viewBox="0 0 ${width} ${height}"><defs><marker id="${marker}" markerWidth="8" markerHeight="8" refX="7" refY="3" orient="auto"><path d="M0,0 L7,3 L0,6 Z" fill="#C65D3B"/></marker></defs>${paths}${boxes}</svg>`;
}

function branchNotes(graph) {
  const nodes = graph.nodes || [];
  const indexOf = new Map(nodes.map((node, index) => [node.id, index]));
  return (graph.edges || []).map((edge) => {
    const from = indexOf.get(edge.from);
    const to = indexOf.get(edge.to);
    if (from == null || to == null || to === from + 1) return '';
    return `<p class="edge-note">${escapeHtml(nodes[from].role)} → ${escapeHtml(nodes[to].role)}: ${escapeHtml(edge.when || 'continues')}</p>`;
  }).join('');
}

function renderWorkflowSvg(graph) {
  const nodes = graph.nodes || [];
  const edges = graph.edges || [];
  const size = 6;
  if (nodes.length <= size) return renderSlice(graph, nodes, edges, '') + branchNotes(graph);
  const parts = [];
  for (let start = 0; start < nodes.length; start += size) {
    const slice = nodes.slice(start, start + size);
    const ids = new Set(slice.map((node) => node.id));
    const inside = edges.filter((edge) => ids.has(edge.from) && ids.has(edge.to));
    parts.push(renderSlice(graph, slice, inside, start === 0 ? '' : ' continued'));
  }
  return `${parts.join('')}${branchNotes(graph)}`;
}

module.exports = { renderWorkflowSvg };
