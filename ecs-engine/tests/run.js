// No child process requirement. Also works on Node 20 on Windows without
// depending on shell glob expansion or newer test-runner flags.
import { readdir } from 'node:fs/promises';

const files = await readdir(new URL('.', import.meta.url));
for (const name of files.filter(name => name.endsWith('.test.js')).sort()) await import('./' + name);
