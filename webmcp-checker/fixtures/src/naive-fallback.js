import { description, execute, inputSchema } from './shared.js';
// The easy mistake: the new entry point with the old tool shape. Chrome accepts it and drops the description.
const context = window.toolManager ?? document.modelContext ?? navigator.modelContext;
context?.registerTool({ name: 'search', description, inputSchema, execute });
