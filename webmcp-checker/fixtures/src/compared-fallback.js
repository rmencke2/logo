import { description, execute, inputSchema, naturalLanguageProperties } from './shared.js';
const { signal } = new AbortController();
const context = window.toolManager ?? document.modelContext;
if (context === window.toolManager) context.registerTool({ name: 'search', execute, naturalLanguageProperties, signal }, { signal });
else context.registerTool({ name: 'search', description, inputSchema, execute }, { signal });
