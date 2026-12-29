import { execute, naturalLanguageProperties } from './shared.js';
window.toolManager?.registerTool({ name: 'home-only', execute, naturalLanguageProperties });
document.querySelector('a').addEventListener('click', (event) => {
  event.preventDefault();
  history.pushState({}, '', event.currentTarget.href);
  document.querySelector('h1').textContent = 'About';
});
