'use strict';

// Phase 7G packets are frozen history. The shared code has moved on, so a rebuild here would overwrite them with different content.
// To reproduce them, check out commit 534dc0684c4ef8c7d34d389b9a5c965a6f9cce4b in a separate worktree and run this script there.
console.error('Phase 7G packets are frozen and were not rebuilt. See the note in this file to reproduce them.');
process.exitCode = 1;
