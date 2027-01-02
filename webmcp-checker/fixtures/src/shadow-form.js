import { execute, naturalLanguageProperties } from './shared.js';
// Submit events inside a shadow root never reach the window, so listening there is not enough.
const root = document.body.appendChild(document.createElement('div')).attachShadow({ mode: 'closed' });
root.innerHTML = '<form action="/submitted"><input name="q" value="1"><button>Go</button></form>';
window.toolManager?.registerTool({ name: 'search', execute, naturalLanguageProperties });
setTimeout(() => root.querySelector('button').click(), 100);
