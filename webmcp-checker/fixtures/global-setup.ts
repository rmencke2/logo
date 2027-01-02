import type { TestProject } from 'vitest/node';
import { serveFixtures } from './serve.ts';

/** One fixture server for all browser tests. It fails the run if any tool ran or any form was sent. */
export default async function setup(project: TestProject) {
  const server = await serveFixtures();
  project.provide('fixtures', server.url);
  return async () => {
    await server.close();
    const forbidden = server.requests.filter((r) => r.includes('/tool-executed') || r.includes('/submitted') || !r.startsWith('GET '));
    if (forbidden.length) { console.error('The checker ran a tool or sent a form:', forbidden); process.exitCode = 1; }
  };
}

declare module 'vitest' {
  export interface ProvidedContext { fixtures: string }
}
