import { description, execute, inputSchema, naturalLanguageProperties } from './shared.js';
const controller = new AbortController();
const { signal } = controller;
function register(name) {
  if (window.toolManager) {
    // In both places, so it works with Chrome 162 and with the spec draft.
    return window.toolManager.registerTool({ name, execute, naturalLanguageProperties, signal }, { signal });
  }
  const legacy = document.modelContext ?? navigator.modelContext;
  return legacy?.registerTool({ name, description, inputSchema, execute }, { signal });
}
register('search');
register('compare');
