import { execute, naturalLanguageProperties } from './shared.js';
const controller = new AbortController();
window.toolManager?.registerTool({ name: 'search', execute, naturalLanguageProperties, signal: controller.signal, exposedToOrigins: ['https://app.example'] });
