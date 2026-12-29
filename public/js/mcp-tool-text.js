'use strict';

/**
 * Reads a tool list that a person typed or pasted, one tool per line. The submit form, the approval form and both edit
 * forms use this one file: the server through services/mcpToolText.js, the pages as window.McpToolText.
 *
 * Until 23 Sep 2026 the submit form removed line breaks before it split the text, so eleven tools were stored as one
 * long name. Every kind of line break must stay a line break here. Names are only split at a separator that is there.
 */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.McpToolText = make();
}(typeof self !== 'undefined' ? self : this, () => {
  const LINE_BREAKS = /\r\n|[\r\n\u000B\u000C\u0085\u2028\u2029]/g;
  const CONTROL = /[\u0000-\u0008\u000E-\u001F\u007F]/g;
  const MAX_NAME = 64;
  const NAME = '[A-Za-z0-9_.:/-]+';
  const PLAIN_NAME = new RegExp(`^${NAME}$`);
  const NAME_THEN_TEXT = /^([A-Za-z0-9_./-]+):\s+(\S.*)$/;

  function readLine(line) {
    const labelled = line.match(NAME_THEN_TEXT);
    if (labelled) return [{ name: labelled[1], description: labelled[2].trim() }];
    const separator = [' — ', ' - '].find((candidate) => line.includes(candidate));
    if (separator) {
      const [name, ...rest] = line.split(separator);
      return [{ name: name.trim(), description: rest.join(separator).trim() }];
    }
    const listed = line.split(',').map((part) => part.trim()).filter(Boolean);
    if (listed.length > 1 && listed.every((part) => PLAIN_NAME.test(part))) return listed.map((name) => ({ name, description: '' }));
    return [{ name: line, description: '' }];
  }

  /** @returns {{ name: string, description: string }[]} */
  function parseToolLines(raw, maxLength = Infinity) {
    if (typeof raw !== 'string') return [];
    return raw
      .replace(LINE_BREAKS, '\n')
      .replace(/\t/g, ' ')
      .replace(CONTROL, '')
      .slice(0, maxLength)
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .flatMap(readLine);
  }

  /** A name with spaces or other signs, or a very long one, is often several names or a name with its description. */
  const isPlainToolName = (name) => PLAIN_NAME.test(String(name || '')) && String(name).length <= MAX_NAME;

  /** @returns {string[]} names that a person should look at */
  const oddToolNames = (tools) => (Array.isArray(tools) ? tools : []).map((tool) => String(tool?.name || '')).filter((name) => !isPlainToolName(name));

  const oneLine = (value) => String(value || '').replace(/\s+/g, ' ').trim();

  /** For the edit forms. A description can have several lines; here each tool gets one. */
  const toolsToText = (tools) => (Array.isArray(tools) ? tools : [])
    .map((tool) => (oneLine(tool.description) ? `${oneLine(tool.name)} — ${oneLine(tool.description)}` : oneLine(tool.name)))
    .join('\n');

  /** What a form sends: the tools it was filled with when nobody touched the text, so saving another field changes no tool. */
  const toolsFromForm = (text, filledWith) => (Array.isArray(filledWith) && text === toolsToText(filledWith) ? filledWith : parseToolLines(text));

  return { MAX_NAME, parseToolLines, isPlainToolName, oddToolNames, toolsToText, toolsFromForm };
}));
