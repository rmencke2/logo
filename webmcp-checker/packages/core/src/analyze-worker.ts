import { parentPort, workerData } from 'node:worker_threads';
import { analyzeScript } from './analyze-script.ts';
import type { Ruleset, ScriptSource } from './types.ts';

const rules = workerData as Ruleset;
parentPort!.on('message', (src: ScriptSource) => parentPort!.postMessage(analyzeScript(src, rules)));
