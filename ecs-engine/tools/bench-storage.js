// Run with node --expose-gc. Timing and V8 allocation sampling are separate
// passes over the same deterministic workloads. No inspector port is opened.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { Session } from 'node:inspector/promises';
import { cpus } from 'node:os';
import { component, World } from '../src/ecs.js';

const Position = component('Position', { x: 0, y: 0 });
const Velocity = component('Velocity', { x: 1, y: 1 });
const Marker = component('Marker');
const config = { seed: 0x2415ec5, sizes: [1000, 10000, 50000], warmups: 3, rounds: 11, samplingInterval: 1024 };
const round = value => Math.round(value * 1000) / 1000;
const percentile = (values, p) => [...values].sort((a, b) => a - b)[Math.ceil(values.length * p) - 1];

function setup(kind, n, cacheQueries, bulk) {
  const world = new World({ cacheQueries });
  const entities = Array.from({ length: n }, (_, x) => {
    const id = world.create();
    world.set(id, Position, { x, y: n - x });
    return id;
  });
  let state = config.seed;
  // Shuffle once so sparse membership is not a contiguous range of slots.
  for (let i = n - 1; i > 0; --i) {
    state ^= state << 13; state ^= state >>> 17; state ^= state << 5;
    const j = (state >>> 0) % (i + 1);
    [entities[i], entities[j]] = [entities[j], entities[i]];
  }
  for (let i = 0; i < n; i++) {
    if (kind === 'dense' || i % 2 === 0) world.set(entities[i], Velocity);
    if (kind === 'sparse' && i % 16 < 2) world.set(entities[i], Marker);
  }
  const query = kind === 'sparse' ? [Position, Velocity, Marker] : [Position, Velocity];
  const positions = world.pool(Position);
  const changes = kind === 'churn' ? n / 10 : 0;
  let cursor = 0;
  function mutate() {
    // Each step transfers Velocity between neighbours in 10% of the pairs
    // of entities (5% of all entities lose it, 5% gain it).
    for (let k = 0; k < changes; k += 2) {
      const id = entities[cursor], other = entities[cursor + 1];
      world.remove(id, Velocity);
      world.set(other, Velocity);
      entities[cursor] = other;
      entities[cursor + 1] = id;
      cursor = (cursor + 2) % n;
    }
  }
  function visit() {
    let sum = 0;
    if (bulk) {
      world.forEach(query, id => { sum += positions.data.x[positions.row(id)]; });
    } else {
      for (const id of world.query(...query)) sum += positions.data.x[positions.row(id)];
    }
    return sum;
  }
  const hits = [...world.query(...query)].length;
  assert.equal(hits, kind === 'dense' ? n : kind === 'sparse' ? Math.ceil(n / 16) : n / 2);
  return { world, hits, changes, mutate, visit };
}

function timedBlock(job, iterations) {
  let total = 0, structuralMs = 0, checksum = 0;
  if (job.changes) {
    for (let i = 0; i < iterations; ++i) {
      const start = performance.now();
      job.mutate();
      const mid = performance.now();
      checksum += job.visit();
      total += performance.now() - mid;
      structuralMs += mid - start;
    }
  } else {
    const start = performance.now();
    for (let i = 0; i < iterations; ++i) checksum += job.visit();
    total = performance.now() - start;
  }
  return { checksum, queryUs: total * 1000 / iterations,
    changeNs: job.changes ? structuralMs * 1e6 / (iterations * job.changes) : null };
}

function allocationPass(job, repeats) {
  let checksum = 0;
  for (let i = 0; i < repeats; ++i) {
    if (job.changes) job.mutate();
    checksum += job.visit();
  }
  return checksum;
}

async function sampleHeap(job, repeats) {
  const session = new Session();
  session.connect();
  try {
    await session.post('HeapProfiler.startSampling', { samplingInterval: config.samplingInterval,
      includeObjectsCollectedByMinorGC: true, includeObjectsCollectedByMajorGC: true });
    const checksum = allocationPass(job, repeats);
    const { profile } = await session.post('HeapProfiler.stopSampling');
    function sampled(node, active = false) {
      active ||= node.callFrame.functionName === 'allocationPass';
      return (active ? node.selfSize : 0) + node.children.reduce((n, child) => n + sampled(child, active), 0);
    }
    return { checksum, estimatedHeapBytesPerStep: round(sampled(profile.head) / repeats) };
  } finally {
    session.disconnect();
  }
}

async function measure(kind, n) {
  const names = ['uncached', 'cached', 'uncachedBulk', 'cachedBulk'];
  const jobs = names.map((_, i) => setup(kind, n, i % 2 === 1, i >= 2));
  const iterations = Math.max(4, Math.ceil(100000 / jobs[0].hits));
  const samples = jobs.map(() => []);
  for (let i = 0; i < config.warmups; ++i) {
    const checksums = jobs.map(job => timedBlock(job, iterations).checksum);
    assert.equal(new Set(checksums).size, 1);
  }
  global.gc();
  const before = jobs[1].world.storageStats().cache;
  for (let i = 0; i < config.rounds; ++i) {
    // Rotate the starting mode each round, visiting every mode once.
    for (let j = 0; j < jobs.length; j++) {
      const index = (i + j) % jobs.length;
      samples[index].push(timedBlock(jobs[index], iterations));
    }
    assert.equal(new Set(samples.map(blocks => blocks[i].checksum)).size, 1);
  }
  const after = jobs[1].world.storageStats().cache;
  assert.deepEqual(after, jobs[3].world.storageStats().cache);
  const hits = after.hits - before.hits, builds = after.builds - before.builds;
  assert.equal(hits + builds, config.rounds * iterations);
  assert.equal(kind === 'churn' ? hits : builds, 0);
  const repeats = Math.max(32, Math.ceil(250000 / jobs[0].hits));
  const allocation = [];
  for (const job of jobs) allocation.push(await sampleHeap(job, repeats));
  assert.equal(new Set(allocation.map(a => a.checksum)).size, 1);
  const results = {};
  for (const [i, blocks] of samples.entries()) {
    const query = blocks.map(b => b.queryUs);
    results[names[i]] = { queryUsP50: round(percentile(query, 0.5)), queryUsP95: round(percentile(query, 0.95)),
      changeNsP50: jobs[i].changes ? round(percentile(blocks.map(b => b.changeNs), 0.5)) : null,
      estimatedHeapBytesPerStep: allocation[i].estimatedHeapBytesPerStep,
      queryBlockUs: query.map(round) };
  }
  const poolBytes = jobs[0].world.storageStats().poolBytes;
  assert.ok(jobs.every(job => job.world.storageStats().poolBytes === poolBytes));
  return { kind, entities: n, matches: jobs[0].hits, mutationsPerStep: jobs[0].changes, iterations,
    allocationSteps: repeats, poolBytes, cacheBytes: after.bytes, cacheAllocatedBytes: after.allocatedBytes,
    cacheAllocations: after.allocations, cacheTimedAllocations: after.allocations - before.allocations,
    cacheHits: hits, cacheBuilds: builds, ...results };
}

if (typeof global.gc !== 'function') throw new Error('Use npm run bench:storage or node --expose-gc tools/bench-storage.js');
const sources = {};
for (const name of ['src/ecs.js', 'src/storage.js', 'tools/bench-storage.js']) {
  const text = await readFile(new URL('../' + name, import.meta.url), 'utf8');
  sources[name] = createHash('sha256').update(text.replaceAll('\r\n', '\n')).digest('hex');
}
const report = { config, sources, environment: { node: process.version, v8: process.versions.v8, os: process.platform,
  arch: process.arch, cpu: cpus()[0].model }, results: [] };
for (const size of config.sizes) {
  for (const kind of ['dense', 'sparse', 'churn']) {
    const r = await measure(kind, size);
    report.results.push(r);
    console.log(kind, size, 'P50 us: scan', r.uncached.queryUsP50, 'cached', r.cached.queryUsP50,
      'scan bulk', r.uncachedBulk.queryUsP50, 'cached bulk', r.cachedBulk.queryUsP50, 'cache bytes', r.cacheBytes);
  }
}
const dir = new URL('../.m1/', import.meta.url);
await mkdir(dir, { recursive: true });
await writeFile(new URL('storage.json', dir), JSON.stringify(report, null, 2) + '\n');
console.log('Results: .m1/storage.json');
