import { description, execute, inputSchema } from './shared.js';
const context = navigator.modelContext;
if (context) context.registerTool({ name: 'search', description, inputSchema, execute });
