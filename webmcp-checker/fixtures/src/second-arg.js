import { execute, naturalLanguageProperties } from './shared.js';
const controller = new AbortController();
const options = { signal: controller.signal, exposedToOrigins: ['https://app.example'] };
window.toolManager?.registerTool({ name: 'search', execute, naturalLanguageProperties }, options);
