'use strict';

// Phase 7H post-freeze cases are frozen history. The shared code has moved on, so running this again would overwrite them with different content.
// To reproduce them, extract commit 23206301 with "git archive" into an empty folder and run this script there.
console.error('Phase 7H post-freeze cases are frozen. Nothing was written. See the note in this file to reproduce them.');
process.exit(1);
