# Assessment prompts

The versioned prompts are in `services/assessmentEngine/prompts/`. Each file has an id, a version, a purpose, and the instruction body. `promptRegistry.js` hashes the body into the run manifest.

No live model has used these prompts yet. The mock test loads the same files and checks that the pipeline records their versions. Do not paste the golden Harbor report into a prompt.
