'use strict';

// Phase 7F packets are frozen history. The shared code has moved on, so a rebuild here would overwrite them with different content.
// To reproduce them, check out commit 656d10099467959de41274901c6523f2c55e15d9 in a separate worktree and run this script there.
console.error('Phase 7F packets are frozen and were not rebuilt. See the note in this file to reproduce them.');
process.exitCode = 1;
