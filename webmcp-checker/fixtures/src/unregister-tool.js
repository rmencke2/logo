import { execute, naturalLanguageProperties } from './shared.js';
const manager = window.toolManager;
manager?.registerTool({ name: 'search', execute, naturalLanguageProperties });
window.addEventListener('pagehide', () => { if (manager?.unregisterTool) manager.unregisterTool('search'); });
