import { execute, naturalLanguageProperties } from './shared.js';
window.toolManager?.registerTool({ name: 'search', execute, naturalLanguageProperties, exposedTo: ['https://app.example'], compositionUnderAncestors: ['*'] });
