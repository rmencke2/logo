import { description, execute, inputSchema } from './shared.js';
const tools = [];
document.modelContext ??= { async registerTool(tool) { tools.push(tool); }, async getTools() { return tools; } };
document.modelContext.registerTool({ name: 'search', description, inputSchema, execute });
