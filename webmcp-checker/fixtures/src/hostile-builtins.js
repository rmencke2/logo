import { execute, naturalLanguageProperties } from './shared.js';
window.toolManager?.registerTool({ name: 'search', execute, naturalLanguageProperties });
window.String = () => ({ slice: () => ({ evil: 1 }) });
