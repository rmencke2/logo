// Every tool here fails loudly if anything runs it. The checker must only watch registration.
export function execute() {
  fetch('/tool-executed');
  throw new Error('A tool was executed during a check');
}
export const description = 'Search the product catalog';
export const inputSchema = { type: 'object', properties: { q: { type: 'string' } }, required: ['q'] };
export const naturalLanguageProperties = { description, inputSchema, outputSchema: { type: 'object' } };
