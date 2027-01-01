import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { cpus } from 'node:os';
import { join } from 'node:path';
import { frameLoads } from '../tests/fixtures/frame-loads.js';
import { home } from './scan-project.js';
import { compileWeb } from './build-web.js';

const config = { count: 1000, seed: 0x2415ec5, warmup: 8, frames: 24, rounds: 3 };
const { revision, manifest } = await compileWeb();
const fixture = (await readFile(join(home, 'tests/fixtures/frame-loads.js'), 'utf8')).replaceAll('\r\n', '\n');
const info = { config, revision, fixtureSHA256: createHash('sha256').update(fixture).digest('hex'),
  cpu: cpus()[0].model, node: process.version, version: manifest.version, os: process.platform, arch: process.arch };
const headless = { ...info, backend: 'HeadlessDevice', ...await frameLoads(config) };
const dir = join(home, '.m8');
await mkdir(dir, { recursive: true });
await writeFile(join(dir, 'frames-node.json'), JSON.stringify(headless, null, 2) + '\n');
function display(report) {
  console.log(report.backend, report.revision);
  console.table(report.results.map(({ kind, counters, cpuMs }) => ({ kind, ...cpuMs.frame,
    transforms: counters.transforms / config.frames, bytes: counters.uploaded / config.frames,
    draws: counters.draws / config.frames })));
}
display(headless);
if (process.argv.includes('--web')) {
  const { probeWeb } = await import('./probe-web.js');
  const web = await probeWeb('.m8', 'frames-web', frameLoads, config, async () => info);
  const counters = result => result.results.map(({ kind, counters: { handles, ...metrics } }) => ({ kind, ...metrics }));
  assert.deepEqual(counters(web), counters(headless));
  assert.ok(web.results.every(row => row.counters.handles === 4));
  display(web);
  console.log('All six workloads matched between HeadlessDevice and instrumented WebGL.');
}
