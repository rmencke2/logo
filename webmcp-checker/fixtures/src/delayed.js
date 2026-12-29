import { execute, naturalLanguageProperties } from './shared.js';
const add = (name) => window.toolManager?.registerTool({ name, execute, naturalLanguageProperties });
setTimeout(() => add('after-delay'), 2000);
window.addEventListener('scroll', () => add('after-scroll'), { once: true });
