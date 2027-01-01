import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { compileWeb } from './build-web.js';

const count = n => Number.isSafeInteger(n) && n >= 0;
const positive = n => Number.isFinite(n) && n > 0;

function checkMeasurements(sample) {
  assert.ok(positive(sample.firstFrameMs), 'Missing startup measurement');
  assert.ok(Array.isArray(sample.viewport) && sample.viewport.length === 3 && sample.viewport.every(positive),
    'Invalid viewport or device pixel ratio');
  assert.ok(count(sample.tick) && count(sample.dropped), 'Invalid simulation counters');
  assert.ok(count(sample.samples) && sample.samples > 0 && sample.samples <= 240, 'Invalid frame count');
  assert.ok(sample.peakJSHeapBytes === null || positive(sample.peakJSHeapBytes), 'Invalid JS heap measurement');
  for (const name of ['cpu', 'interval']) {
    const p50 = sample[name + 'P50'], p95 = sample[name + 'P95'];
    assert.ok(Number.isFinite(p50) && Number.isFinite(p95) && p50 >= 0 && p95 >= p50,
      'Invalid ' + name + ' measurements');
  }
}

function checkScene({ index, labels, resources }, draws) {
  const expected = index === 0 ? ['Hello, World!', '进入画廊   →'] : ['Orbit Gallery', '←   返回首页'];
  assert.ok((index === 0 || index === 1) && Array.isArray(labels) && expected.every(text => labels.includes(text)),
    'Missing labels for scene ' + index);
  assert.equal(draws, 5, 'Unexpected scene draw count');
  assert.equal(resources.jobs, 0, 'Incomplete scene load');
  assert.equal(resources.owners, 1, 'Unexpected scene ownership');
  for (const field of ['loaded', 'nodes', 'textures', 'listeners', 'observers', 'voices', 'bodies']) {
    assert.ok(count(resources[field]), 'Missing or invalid resource count: ' + field);
  }
}

// A browser export can establish application behavior, but it cannot prove
// that a physical device was used. Keep that information separate.
export function checkReport(report, revision) {
  const before = report.previous;
  assert.ok(before, 'Missing the run before reload');
  const baselines = new Map();
  for (const sample of [before, report]) {
    assert.equal(sample.revision, revision, 'Different release revision');
    assert.equal(sample.error, 0, 'WebGL error');
    checkMeasurements(sample);
    assert.ok(sample.busy === false && sample.index === 0, 'Home scene is not ready');
    checkScene(sample, sample.stats.drawCalls);
    let lastTick = 0, lastScene;
    for (const event of sample.transitions) {
      assert.ok(count(event.tick) && event.tick >= lastTick && event.tick <= sample.tick, 'Invalid transition order');
      lastTick = event.tick;
      if (event.event !== 'scene') continue;
      checkScene(event, event.drawCalls);
      lastScene = event.index;
      if (!baselines.has(lastScene)) baselines.set(lastScene, event.resources);
      assert.deepEqual(event.resources, baselines.get(lastScene), 'Resources changed on scene re-entry');
    }
    assert.equal(lastScene, 0, 'Missing home scene record before or after reload');
    assert.deepEqual(sample.resources, baselines.get(0), 'Home resources changed across return or reload');
  }
  const changes = before.transitions.filter(t => t.event === 'scene');
  const start = changes.findIndex((t, i) => t.index === 0 && changes[i + 1]?.index === 1 && changes[i + 2]?.index === 0);
  assert.ok(start >= 0, 'Missing home → gallery → home');
  const [home, gallery, back] = changes.slice(start, start + 3);
  assert.ok(home.tick < gallery.tick && gallery.tick < back.tick, 'Scene steps did not advance');
  const returned = before.transitions.indexOf(back);
  const hidden = before.transitions.findIndex((t, i) => i > returned && t.event === 'hidden' && t.index === 0 &&
    before.transitions[i + 1]?.event === 'visible' && before.transitions[i + 1].index === 0);
  assert.ok(hidden >= 0, 'Missing background and resume after returning home');
  const paused = before.transitions[hidden], resumed = before.transitions[hidden + 1];
  assert.ok(paused.paused === true && resumed.paused === false && paused.tick === resumed.tick,
    'Simulation advanced in background');
  assert.ok(before.tick > resumed.tick, 'No simulation after resume');
  assert.ok(before.samples > 1 && before.intervalP50 > 0, 'Missing frame samples');
  return { revision, sceneTicks: [home.tick, gallery.tick, back.tick], pausedAt: paused.tick,
    firstFrameMs: before.firstFrameMs, samples: before.samples, cpuMs: [before.cpuP50, before.cpuP95],
    frameIntervalMs: [before.intervalP50, before.intervalP95], peakJSHeapBytes: before.peakJSHeapBytes ?? null };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!process.argv[2]) throw new Error('Usage: node tools/check-report.js <export.json>');
  const report = JSON.parse((await readFile(process.argv[2], 'utf8')).replace(/^\uFEFF/, ''));
  console.log(checkReport(report, (await compileWeb()).revision));
  console.log('Web report checks passed for this browser session.');
}
