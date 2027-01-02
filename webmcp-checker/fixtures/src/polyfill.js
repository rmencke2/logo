import { description, execute, inputSchema } from './shared.js';
// Stands in for a polyfill that installs the old API on the page.
const tools = new Map();
if (!('modelContext' in document)) {
  Object.defineProperty(Document.prototype, 'modelContext', {
    configurable: true,
    get: () => context,
  });
}
const context = { async registerTool(tool) { tools.set(tool.name, tool); }, async getTools() { return [...tools.values()]; } };
setTimeout(() => document.modelContext.registerTool({ name: 'search', description, inputSchema, execute }), 50);
