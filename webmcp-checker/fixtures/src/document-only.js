import { description, execute, inputSchema } from './shared.js';
const controller = new AbortController();
if ('modelContext' in document) document.modelContext.registerTool({ name: 'search', description, inputSchema, execute }, { signal: controller.signal });
