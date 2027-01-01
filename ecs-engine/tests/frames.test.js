import test from 'node:test';
import assert from 'node:assert/strict';
import { Engine } from '../src/index.js';
import { frameLoads } from './fixtures/frame-loads.js';

test('whole frames cover six deterministic loads and report every engine stage', async () => {
  const config = { count: 100, seed: 0x2415ec5, warmup: 3, frames: 6, rounds: 3 };
  const { results } = await frameLoads(config);
  const engine = new Engine();
  const names = ['frame', ...engine.schedule.compile()];
  engine.dispose();
  const { frames } = config;
  assert.deepEqual(results.map(r => r.kind), ['static', 'sparse', 'dense', 'churn', 'deep', 'wide']);
  for (const { counters, runs, cpuMs } of results) {
    assert.equal(counters.refs, config.count);
    assert.equal(counters.draws, frames);
    assert.equal(runs.length, config.rounds);
    assert.deepEqual(Object.keys(cpuMs), names);
    for (const { p50, p95 } of Object.values(cpuMs)) assert.ok(0 <= p50 && p50 <= p95);
  }
  const [idle, sparse, dense, churn, deep, wide] = results.map(r => r.counters);
  assert.deepEqual([idle.uploaded, idle.quads, idle.transforms], [0, 0, 0]);
  assert.equal(sparse.uploaded, frames * 128);
  assert.equal(dense.uploaded, frames * 100 * 128);
  assert.ok(churn.cacheBuilds > 0 && churn.replaced === 5 && churn.uploaded > frames * 5 * 128);
  assert.deepEqual([deep.levelCount, wide.maxWidth], [101, 100]);
  assert.equal(deep.uploaded, wide.uploaded);
  assert.equal(deep.transforms, wide.transforms);
});
