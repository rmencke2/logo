import { installChrome, loadRuleset } from '../packages/core/src/index.ts';

const version = process.argv[2] ?? loadRuleset().target.chromeVersion;
console.log(`Installing Chrome for Testing ${version}…`);
console.log(await installChrome(version));
