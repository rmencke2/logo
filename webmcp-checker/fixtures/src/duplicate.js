import { execute, naturalLanguageProperties } from './shared.js';
const register = () => window.toolManager?.registerTool({ name: 'search', execute, naturalLanguageProperties }).catch(() => {});
register();
register();
