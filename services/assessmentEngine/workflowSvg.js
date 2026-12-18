'use strict';

function escapeHtml(value) {
  return String(value || '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
}

function wrapLabel(label) {
  const words = String(label || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let current = '';
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length > 78 && current) {
      lines.push(current);
      current = word;
    } else {
      current = next;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 3);
}

function renderWorkflowSvg(graph) {
  const nodes = graph.nodes || [];
  const width = 760;
  const row = 96;
  const boxHeight = 78;
  const height = 24 + nodes.length * row;
  const positions = new Map();
  nodes.forEach((node, index) => {
    positions.set(node.id, { x: 16, y: 12 + index * row });
  });
  const indexOf = new Map(nodes.map((node, index) => [node.id, index]));
  const edges = (graph.edges || []).map((edge) => {
    const from = positions.get(edge.from);
    const to = positions.get(edge.to);
    const fromIndex = indexOf.get(edge.from);
    const toIndex = indexOf.get(edge.to);
    if (!from || !to || fromIndex == null || toIndex == null) return '';
    const when = edge.when ? escapeHtml(String(edge.when).slice(0, 24)) : '';
    if (toIndex === fromIndex + 1) {
      const y = from.y + boxHeight + 12;
      const label = when ? `<text x="500" y="${y}" font-size="10" font-family="sans-serif" fill="#57534e">${when}</text>` : '';
      return `<line x1="300" y1="${from.y + boxHeight}" x2="300" y2="${to.y}" stroke="#C65D3B" stroke-width="1.5"/>${label}`;
    }
    const lane = 690;
    const y1 = from.y + 36;
    const y2 = to.y + 36;
    const label = when ? `<text x="${lane - 36}" y="${Math.round((y1 + y2) / 2)}" font-size="10" font-family="sans-serif" fill="#57534e">${when}</text>` : '';
    return `<path d="M 616 ${y1} H ${lane} V ${y2} H 616" fill="none" stroke="#C65D3B" stroke-width="1.5"/>${label}`;
  }).join('');
  const boxes = nodes.map((node) => {
    const point = positions.get(node.id);
    const lines = wrapLabel(node.label);
    const text = lines.map((line, index) => `<text x="${point.x + 12}" y="${point.y + 36 + index * 14}" font-size="12" font-family="sans-serif" fill="#1c1917">${escapeHtml(line)}</text>`).join('');
    return `<rect x="${point.x}" y="${point.y}" width="600" height="${boxHeight}" rx="6" fill="#fffdf9" stroke="#C65D3B"/><text x="${point.x + 12}" y="${point.y + 18}" font-size="10" font-family="sans-serif" fill="#C65D3B">${escapeHtml(node.role)}</text>${text}`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" role="img" aria-label="${escapeHtml(graph.id || 'Workflow')}" viewBox="0 0 ${width} ${height}">${edges}${boxes}</svg>`;
}

module.exports = { renderWorkflowSvg };
