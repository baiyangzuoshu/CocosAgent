import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual as equal } from 'node:util';
import { fingerprint, json, manifest, root, scratch } from './trace-input.js';

const frozen = join(root, 'docs/traces');
const resourceKeys = ['nodes', 'images', 'labels', 'referencedImages'];
const strings = a => Array.isArray(a) && a.every(x => typeof x === 'string');
const count = n => Number.isSafeInteger(n) && n >= 0;
const record = obj => obj && typeof obj === 'object' && !Array.isArray(obj);
const tolerance = manifest.tolerance;

// Invalid inputs must not become an apparent match just because BOTH probes
// omitted a frame, measured a different scene or failed to read a pixel.
function validate(trace, runtime) {
  assert.equal(trace.runtime, runtime, 'Expected ' + runtime + ' trace');
  assert.equal(trace.schema, manifest.schema, 'Wrong trace schema');
  assert.equal(trace.manifest, fingerprint, 'Wrong fixture fingerprint');
  assert.match(trace.engineSHA256, /^[a-f0-9]{64}$/);
  assert.match(trace.version, /^\d+\.\d+\.\d+/);
  if (runtime === 'creator') assert.equal(trace.version, manifest.reference, 'Wrong Creator version');
  for (const key of ['node', 'os', 'arch', 'chromium', 'backend']) {
    assert.ok(typeof trace.environment?.[key] === 'string' && trace.environment[key], 'Missing ' + key);
  }
  assert.equal(trace.environment.backend, 'WebGL 1 / SwiftShader');
  assert.deepEqual(trace.cases.map(c => c.id), manifest.cases.map(c => c.id), 'Unexpected case list');
  for (const [index, fixture] of manifest.cases.entries()) {
    const { id, warnings, frames } = trace.cases[index];
    assert.ok(strings(warnings), id + ': missing warnings');
    assert.equal(frames.length, fixture.frames.length, id + ': incomplete frames');
    for (const [i, row] of frames.entries()) {
      const number = i + manifest.clock.firstFrame;
      const where = runtime + ' ' + id + ' frame ' + number + ': ';
      assert.equal(row.frame, number, where + 'wrong frame number');
      assert.ok(Number.isFinite(row.dt) && strings(row.callbacks) && strings(row.events), where + 'bad timeline');
      assert.ok(record(row.nodes) && record(row.pixels), where + 'missing snapshots');
      for (const [path, node] of Object.entries(row.nodes)) {
        assert.ok(path.startsWith('/') && Array.isArray(node.matrix) && node.matrix.length === 6 &&
          node.matrix.every(Number.isFinite), where + path + ' invalid matrix');
        assert.ok(!('text' in node) || typeof node.text === 'string', where + path + ' invalid text');
      }
      assert.ok(strings(row.visible) && row.visible.every(path => Object.hasOwn(row.nodes, path)),
        where + 'invalid visible path');
      assert.ok(Array.isArray(row.batches) && row.batches.every(n => count(n) && n > 0) &&
        row.batches.reduce((sum, n) => sum + n, 0) === row.visible.length, where + 'invalid batches');
      const native = row.native;
      assert.ok(strings(native?.phases) && native.phases.length && count(native.liveGLTextures) &&
        Array.isArray(native.draws) && native.draws.length === row.batches.length &&
        native.draws.every(d => d.method === 'drawElements' && count(d.count) && count(d.offset)),
      where + 'invalid WebGL samples');
      assert.deepEqual(row.indices, native.draws.map(d => d.count), where + 'inconsistent GL counts');
      for (const key of Object.keys(fixture.pixels)) {
        const rgba = row.pixels[key];
        assert.ok(Array.isArray(rgba) && rgba.length === 4 && rgba.every(v => count(v) && v <= 255),
          where + 'invalid pixel ' + key);
      }
      assert.ok(resourceKeys.every(key => count(row.resources?.[key])), where + 'invalid resources');
    }
  }
}

// Compare by stable scene path. Field names identify the first observable
// boundary, not an inferred implementation cause inside the other runtime.
function compareCase(fixture, left, right, sameRuntime) {
  const differences = [];
  const add = (frame, system, object, field, expected, actual) => {
    if (!equal(expected, actual)) {
      differences.push({ case: fixture.id, frame, system, object, field, expected: expected ?? null, actual: actual ?? null });
    }
  };
  // Import warnings differ by design across backends. Check them on replay.
  if (sameRuntime) add(0, 'Import', fixture.id, 'warnings', left.warnings, right.warnings);
  for (const [i, a] of left.frames.entries()) {
    const b = right.frames[i];
    const diff = (...args) => add(a.frame, ...args);
    const sequence = (key, system, identify) => {
      const x = a[key], y = b[key];
      for (let k = 0; k < Math.max(x.length, y.length); k++) {
        if (x[k] !== y[k]) diff(system, identify(x[k] ?? y[k]), key + '[' + k + ']', x[k], y[k]);
      }
    };
    if (Math.abs(a.dt - b.dt) > tolerance.dt) diff('Update', 'clock', 'dt', a.dt, b.dt);
    sequence('callbacks', 'Lifecycle', name => name.split('#')[0]);
    sequence('events', 'Update', name => name.includes(' /') ? name.slice(name.indexOf('/')) : 'frame');
    const paths = new Set([...Object.keys(a.nodes), ...Object.keys(b.nodes)]);
    for (const path of [...paths].sort()) {
      const x = a.nodes[path], y = b.nodes[path];
      if (!x || !y) {
        diff('Commit', path, 'present', !!x, !!y);
        continue;
      }
      if (x.matrix.some((v, j) => Math.abs(v - y.matrix[j]) > tolerance.matrix)) {
        diff('Transform', path, 'matrix', x.matrix, y.matrix);
      }
      diff('Labels', path, 'text', x.text, y.text);
    }
    const reordered = equal([...a.visible].sort(), [...b.visible].sort());
    sequence('visible', reordered ? 'Hierarchy' : 'Cull', path => path);
    diff('Batch', manifest.camera.path, 'batches', a.batches, b.batches);
    diff('Submit', manifest.camera.path, 'indices', a.indices, b.indices);
    for (const [key, xy] of Object.entries(fixture.pixels)) {
      const x = a.pixels[key], y = b.pixels[key];
      if (x.some((v, j) => Math.abs(v - y[j]) > tolerance.pixel)) {
        diff('Submit', '(' + xy.join(',') + ')', 'pixels.' + key, x, y);
      }
    }
    for (const key of resourceKeys) diff('Resources', fixture.id, 'resources.' + key, a.resources[key], b.resources[key]);
    if (sameRuntime) {
      for (const key of ['phases', 'draws', 'liveGLTextures', 'textureEntities', 'stats']) {
        diff('Backend', fixture.id, 'native.' + key, a.native[key], b.native[key]);
      }
    }
  }
  return { id: fixture.id, frames: left.frames.length, first: differences[0] ?? null, differences };
}

function compareCases(left, right) {
  return manifest.cases.map((f, i) => compareCase(f, left.cases[i], right.cases[i], left.runtime === right.runtime));
}

export function compareTraces(creator, ecs) {
  validate(creator, 'creator');
  validate(ecs, 'ecs');
  assert.deepEqual(creator.environment, ecs.environment, 'Trace environments differ');
  const cases = compareCases(creator, ecs);
  return {
    schema: manifest.schema, manifest: fingerprint, environment: creator.environment,
    versions: { creator: creator.version, ecs: ecs.version },
    first: cases.find(c => c.first)?.first ?? null, cases
  };
}

export async function report(creator, ecs) {
  const current = compareTraces(creator, ecs);
  const reference = await json(join(frozen, 'creator.json'));
  const prototype = await json(join(frozen, 'ecs.json'));
  const baseline = compareTraces(reference, prototype);
  const changes = [];
  for (const [old, now] of [[reference, creator], [prototype, ecs]]) {
    for (const c of compareCases(old, now)) {
      for (const d of c.differences) changes.push({ runtime: now.runtime, ...d });
    }
  }
  // Both sides can drift by a tolerated amount in opposite directions.
  // Catch the resulting new (or resolved) cross-runtime difference as well.
  const keys = result => result.cases.flatMap(c => c.differences.map(d => [d.case, d.frame, d.system, d.object, d.field]));
  if (!changes.length && !equal(keys(baseline), keys(current))) {
    changes.push({ runtime: 'pair', expected: keys(baseline), actual: keys(current) });
  }
  return { ...current, changesFromBaseline: changes };
}

async function main(args) {
  assert.ok(!args.length || args.length === 2, 'Usage: node tools/compare-traces.js [creator.json ecs.json]');
  const [left, right] = args.length ? args : ['creator', 'ecs'].map(name => join(scratch, name + '.json'));
  const result = await report(await json(left), await json(right));
  await mkdir(scratch, { recursive: true });
  await writeFile(join(scratch, 'diff.json'), JSON.stringify(result, null, 2) + '\n');
  for (const c of result.cases) {
    console.log(c.id, c.frames + ' frames, ' + c.differences.length + ' differences', c.first ?? '');
  }
  console.log('.m0/diff.json:', result.changesFromBaseline.length, 'changes from the recorded baseline');
  if (result.changesFromBaseline.length) {
    console.error('First change:', result.changesFromBaseline[0]);
    process.exitCode = 1;
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main(process.argv.slice(2));
}
