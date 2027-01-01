import test from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { Engine } from '../src/index.js';
import { compareTraces, report } from '../tools/compare-traces.js';
import { checkSources, json, manifest, root } from '../tools/trace-input.js';

const read = name => json(join(root, 'docs/traces', name + '.json'));
const [creator, ecs, diff] = await Promise.all(['creator', 'ecs', 'diff'].map(read));
const fixture = id => manifest.cases.find(f => f.id === id);
const sample = (trace, id) => trace.cases.find(c => c.id === id);
const rows = (trace, id) => sample(trace, id).frames;
const result = (trace, id) => sample(compareTraces(creator, trace), id);
const black = [0, 0, 0, 255];

test('M0 sources, frame counts, clocks and all scheduled systems match the pinned evidence', async () => {
  assert.equal(Object.keys(await checkSources()).length, 16);
  const engine = new Engine();
  const phases = engine.schedule.compile();
  engine.dispose();
  assert.equal(phases.length, 17);
  for (const trace of [creator, ecs]) {
    const frames = trace.cases.flatMap(c => c.frames);
    assert.equal(frames.length, 11);
    for (const f of frames) {
      assert.ok(Math.abs(f.dt - 1 / manifest.clock.fps) <= manifest.tolerance.dt);
      assert.deepEqual(f.native.phases, trace === ecs ? phases :
        ['BEFORE_UPDATE', 'AFTER_UPDATE', 'BEFORE_DRAW', 'AFTER_DRAW']);
      assert.equal(f.events[0], 'update');
      assert.deepEqual(f.events.slice(-2), ['beforeSubmit', 'afterSubmit']);
    }
  }
  assert.deepEqual(await report(creator, ecs), diff);
  assert.deepEqual(diff.changesFromBaseline, []);
  assert.deepEqual(diff.cases.map(c => c.differences.length), [19, 0, 0]);
});

test('first mismatch is the original onLoad, with separate text, pixel and draw evidence', () => {
  const { scriptType, expected } = fixture('hello');
  assert.deepEqual(diff.first, { case: 'hello', frame: 1, system: 'Lifecycle', object: '/Canvas',
    field: 'callbacks[0]', expected: '/Canvas#HelloWorld.onLoad', actual: null });
  assert.equal(sample(ecs, 'hello').warnings.some(w => w.includes('skipped ' + scriptType)), expected.missingClass);
  const [first] = rows(creator, 'hello'), [other] = rows(ecs, 'hello');
  assert.deepEqual(first.callbacks, ['/Canvas#HelloWorld.onLoad', '/Canvas#HelloWorld.update']);
  assert.deepEqual(other.callbacks, []);
  assert.equal(first.nodes[expected.labelPath].text, expected.creator);
  assert.equal(other.nodes[expected.labelPath].text, expected.ecs);
  assert.deepEqual(first.indices, [54, 6, 6]);
  assert.deepEqual(other.indices, [6, 6, 6]);
  assert.deepEqual(first.pixels.logo, other.pixels.logo);
  assert.deepEqual(first.pixels.background, first.pixels.hole);
  assert.notDeepEqual(first.pixels.text, other.pixels.text);
  assert.equal(rows(ecs, 'hello')[1].native.stats.uploadBytes, 0);
});

test('actual prefab copy survives one draw, with different batching and GL texture usage', () => {
  for (const trace of [creator, ecs]) {
    const frames = rows(trace, 'hello');
    assert.deepEqual(frames.map(f => f.resources.labels), [1, 1, 2, 1]);
    assert.deepEqual(frames.map(f => f.nodes['/Canvas/Copy']?.text), [undefined, undefined, 'Label', undefined]);
    assert.deepEqual(frames[2].nodes['/Canvas/Copy'].matrix.slice(4), [240, 190]);
    assert.deepEqual(frames[2].batches, trace === creator ? [1, 1, 1, 1] : [1, 1, 2]);
    assert.deepEqual(frames.map(f => f.native.liveGLTextures), trace === creator ? [6, 6, 7, 6] : [3, 3, 3, 3]);
  }
});

test('five sprites preserve tree order, hidden subtree, z change and real draw counts', () => {
  const { expected } = fixture('order');
  for (const trace of [creator, ecs]) {
    const frames = rows(trace, 'order');
    const names = f => f.visible.map(path => path.split('/').at(-1));
    assert.deepEqual(frames.map(names), [expected.order, ['B', 'B1'], ['B', 'B1', 'A', 'A1', 'A2']]);
    assert.deepEqual(frames.map(f => f.batches), expected.batches);
    assert.deepEqual(frames.map(f => f.indices), [[12, 12, 6], [6, 6], [6, 18, 6]]);
    assert.deepEqual(frames[0].native.draws.map(d => d.offset), trace === creator ? [0, 24, 48] : [0, 0, 0]);
    for (const name of ['A', 'A1', 'A2']) {
      assert.deepEqual(frames[1].pixels[name], black);
      assert.deepEqual(frames[2].pixels[name], frames[0].pixels[name]);
    }
  }
});

test('parent pose reaches the child immediately and a deferred destroy removes both before drawing', () => {
  const { expected } = fixture('lifetime');
  for (const trace of [creator, ecs]) {
    const frames = rows(trace, 'lifetime');
    assert.deepEqual(frames[1].nodes['/Canvas/P/Child'].matrix, expected.childWorldAt2);
    assert.deepEqual(frames[1].pixels.before, black);
    assert.deepEqual(frames[1].pixels.moved, manifest.textures.H1);
    assert.deepEqual(frames[2].events.slice(1, 4), ['pose /Canvas/P', 'destroy /Canvas/P', 'aliveAfterRequest=true']);
    assert.deepEqual(frames.map(f => f.resources.referencedImages), [2, 2, 1, 1]);
    for (const f of frames.slice(2)) {
      assert.ok(!f.nodes['/Canvas/P'] && !f.nodes['/Canvas/P/Child']);
      assert.deepEqual(f.visible, expected.survivorsAt3);
      assert.deepEqual(f.pixels.moved, black);
      assert.deepEqual(f.pixels.peer, manifest.textures.H2);
    }
  }
});

test('an injected sibling swap is located by path, even with unchanged batch totals', async () => {
  const copy = structuredClone(ecs);
  const frame = rows(copy, 'order')[0];
  frame.nodes = Object.fromEntries(Object.entries(frame.nodes).reverse());
  assert.equal(result(copy, 'order').first, null);
  const v = frame.visible;
  [v[1], v[2]] = [v[2], v[1]];
  const first = result(copy, 'order').first;
  assert.deepEqual(first, { case: 'order', frame: 1, system: 'Hierarchy', object: '/Canvas/A/A1',
    field: 'visible[1]', expected: '/Canvas/A/A1', actual: '/Canvas/A/A2' });
  assert.deepEqual((await report(creator, copy)).changesFromBaseline[0], { runtime: 'ecs', ...first });
});

test('a one-frame stale child transform is located at frame 2', () => {
  const copy = structuredClone(ecs);
  const [initial, moved] = rows(copy, 'lifetime');
  const path = '/Canvas/P/Child';
  moved.nodes[path].matrix = initial.nodes[path].matrix;
  assert.deepEqual(result(copy, 'lifetime').first, { case: 'lifetime', frame: 2, system: 'Transform',
    object: path, field: 'matrix', expected: fixture('lifetime').expected.childWorldAt2, actual: initial.nodes[path].matrix });
});

test('matrix, clock and per-channel pixel tolerances are independent', () => {
  const copy = structuredClone(ecs);
  const frame = rows(copy, 'order')[0];
  frame.nodes['/Canvas/A'].matrix[1] = manifest.tolerance.matrix;
  frame.dt += manifest.tolerance.dt / 2;
  frame.pixels.A[0] += manifest.tolerance.pixel;
  assert.equal(result(copy, 'order').first, null);
  frame.pixels.A[0]++;
  assert.equal(result(copy, 'order').first.field, 'pixels.A');
  frame.nodes['/Canvas/A'].matrix[1] *= 2;
  assert.equal(result(copy, 'order').first.field, 'matrix');
  frame.dt += manifest.tolerance.dt;
  assert.equal(result(copy, 'order').first.field, 'dt');
});

test('no blanket exception for hello, native resource leaks or identical drift on both sides', async () => {
  const copy = structuredClone(ecs), reference = structuredClone(creator);
  rows(copy, 'hello')[0].nodes['/Canvas/label'].text = 'regression';
  rows(copy, 'lifetime')[3].native.liveGLTextures++;
  for (const trace of [copy, reference]) rows(trace, 'order')[0].resources.referencedImages++;
  const changes = (await report(reference, copy)).changesFromBaseline;
  assert.deepEqual(changes.map(c => [c.runtime, c.field]), [
    ['creator', 'resources.referencedImages'], ['ecs', 'text'],
    ['ecs', 'resources.referencedImages'], ['ecs', 'native.liveGLTextures']
  ]);
});

test('replay catches newly divergent pixels even if each backend stays within its own tolerance', async () => {
  const copy = structuredClone(ecs), reference = structuredClone(creator);
  rows(copy, 'order')[0].pixels.A[1] += manifest.tolerance.pixel;
  rows(reference, 'order')[0].pixels.A[1] -= manifest.tolerance.pixel;
  const comparison = await report(reference, copy);
  assert.equal(comparison.changesFromBaseline[0].runtime, 'pair');
  assert.equal(sample(comparison, 'order').first.field, 'pixels.A');
});

test('reject incompatible versions, input hashes, environments, frames and incomplete observations', () => {
  const old = structuredClone(creator);
  old.version = '2.4.14';
  assert.throws(() => compareTraces(old, ecs), /Creator version/);
  const reject = (mutate, pattern) => {
    const copy = structuredClone(ecs);
    mutate(copy, rows(copy, 'order'));
    assert.throws(() => compareTraces(creator, copy), pattern);
  };
  reject(t => { t.manifest = 'stale'; }, /fingerprint/);
  reject(t => { t.environment.chromium = 'different'; }, /environments/);
  reject((t, frames) => frames.pop(), /incomplete frames/);
  reject((t, frames) => { frames[1].frame++; }, /frame number/);
  reject((t, frames) => { delete frames[0].pixels.B; }, /invalid pixel B/);
  reject((t, frames) => { frames[0].indices[0] = 0; }, /inconsistent GL counts/);
});
