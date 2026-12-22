'use strict';

// One list of blocks feeds both outputs, so the Markdown and the HTML cannot say different things.
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[char]));
const cell = (value) => String(value ?? '').replace(/\|/g, '\\|').replace(/\s*\n\s*/g, ' ');

function blocksMarkdown(blocks) {
  return (blocks || []).map((block) => {
    if (block.section) return `## ${block.section}`;
    if (block.heading) return `#### ${block.heading}`;
    if (block.text) return block.text;
    if (block.list) return block.list.map((item) => `- ${item}`).join('\n');
    if (block.steps) return block.steps.map((item, index) => `${index + 1}. ${item}`).join('\n');
    if (block.pre) return `\`\`\`text\n${block.pre}\n\`\`\``;
    if (block.table) {
      return [block.table.head, block.table.head.map(() => '---'), ...block.table.rows]
        .map((row) => `| ${row.map(cell).join(' | ')} |`).join('\n');
    }
    return '';
  }).filter(Boolean).join('\n\n');
}

function blocksHtml(blocks) {
  const items = (list) => list.map((item) => `<li>${esc(item)}</li>`).join('');
  return (blocks || []).map((block) => {
    if (block.section) return `<h2>${esc(block.section)}</h2>`;
    if (block.heading) return `<h4>${esc(block.heading)}</h4>`;
    if (block.text) return `<p>${esc(block.text)}</p>`;
    if (block.list) return `<ul>${items(block.list)}</ul>`;
    if (block.steps) return `<ol>${items(block.steps)}</ol>`;
    if (block.pre) return `<pre>${esc(block.pre)}</pre>`;
    if (block.table) {
      return `<div class="table-wrap"><table><thead><tr>${block.table.head.map((item) => `<th>${esc(item)}</th>`).join('')}</tr></thead><tbody>${block.table.rows.map((row) => `<tr>${row.map((item) => `<td>${esc(item)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    }
    return '';
  }).join('\n');
}

module.exports = { blocksMarkdown, blocksHtml };
