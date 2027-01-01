import test from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { Engine, Hierarchy, Label, Local, Texture, registerFrames } from '../src/index.js';
import { json, project, manifest } from '../tools/trace-input.js';
import { switches } from './fixtures/switches.js';

const scene = name => [{ __type__: 'cc.SceneAsset', scene: { __id__: 1 } }, { __type__: 'cc.Scene', _name: name }];
const prefab = [{ __type__: 'cc.Prefab', data: { __id__: 1 } }, { __type__: 'cc.Node', _name: 'nested' }];

test('shared loads, independent cancellation and exactly-once dependency release in reverse order', async () => {
  const e = new Engine(), g = e.assets, released = [];
  let calls = 0, done;
  g.register({ uuid: 'image', load: () => { ++calls; return new Promise(resolve => { done = resolve; }); },
    release: () => released.push('image') });
  g.register({ uuid: 'sub', depends: ['image'], path: 'icon', bundle: 'UI',
    load: ({ dependencies }) => dependencies.get('image'), release: () => released.push('sub') });
  const ctrl = new AbortController();
  const a = g.bundle('UI').load('icon', { owner: 'A', signal: ctrl.signal });
  const b = g.acquire('sub', { owner: 'B' });
  await Promise.resolve();
  assert.deepEqual(g.describe('image').owners, ['A', 'B']);
  ctrl.abort();
  await assert.rejects(a.ready, { name: 'AbortError' });
  assert.deepEqual(g.describe('image').owners, ['B']);
  done({ loaded: true });
  assert.deepEqual(await b.ready, { loaded: true });
  assert.equal(calls, 1);
  b.release();
  b.release();
  assert.deepEqual(released, ['sub', 'image']);
  assert.deepEqual(g.stats(), { loaded: 0, owners: 0, jobs: 0 });
  e.dispose();
});

test('one failing dependency leaves unrelated users alive, failed requests can retry', async () => {
  const e = new Engine(), g = e.assets;
  let attempts = 0;
  g.register({ uuid: 'shared', value: {} }).register({ uuid: 'bad', depends: ['shared'], load: () => {
    if (++attempts === 1) throw new Error('offline');
    return 42;
  } });
  const good = g.acquire('shared'), first = g.acquire('bad'), second = g.acquire('bad');
  await Promise.all([assert.rejects(first.ready, /offline/), assert.rejects(second.ready, /offline/), good.ready]);
  assert.equal(g.describe('shared').owners.length, 1);
  assert.equal(g.describe('bad').state, 'unloaded');
  const retry = g.acquire('bad');
  assert.equal(await retry.ready, 42);
  assert.equal(attempts, 2);
  retry.release();
  good.release();
  assert.equal(g.stats().loaded, 0);
  e.dispose();
});

test('dependency and bundle errors fail before acquiring references', () => {
  const e = new Engine(), g = e.assets;
  g.register({ uuid: 'a', path: 'one', depends: ['b'] });
  assert.throws(() => g.acquire('a'), /Missing asset b/);
  g.register({ uuid: 'b', depends: ['a'] });
  assert.throws(() => g.acquire('a'), /cycle a -> b -> a/);
  assert.throws(() => g.register({ uuid: 'a' }), /duplicate/);
  assert.throws(() => g.register({ uuid: 'x', path: 'one' }), /Duplicate bundle/);
  assert.throws(() => g.bundle('other').load('one'), /Unknown bundle/);
  assert.equal(g.stats().loaded, 0);
  e.dispose();
});

test('real scene and subresources preload without live nodes, then an independent Prefab is overridden', async () => {
  const hello = manifest.cases.find(c => c.id === 'hello');
  const e = new Engine({ decode: async url => ({ url }) });
  const entries = await Promise.all(hello.textures.map(async url =>
    ({ url, meta: await json(join(project, url + '.meta')) })));
  registerFrames(e.assets, entries, 'main');
  const depends = entries.flatMap(entry => Object.values(entry.meta.subMetas).map(m => m.uuid));
  const original = await json(join(project, hello.prefab));
  e.assets.register({ uuid: 'hello', kind: 'scene', value: await json(join(project, hello.scene)), depends });
  e.assets.register({ uuid: 'label', bundle: 'BundleMain', path: 'label', kind: 'prefab', value: original });
  const runtime = { renderLabel: text => ({ text }) };
  const ticket = e.scenes.preload('hello');
  await ticket.ready;
  assert.equal(e.world.pool(Hierarchy).size, 0);
  assert.equal(e.world.pool(Texture).size, 2);
  assert.equal(e.scenes.current, null);
  const active = e.scenes.activate(ticket, runtime);
  assert.throws(() => e.scenes.activate(ticket), /Invalid/);
  e.step();
  assert.equal(e.stats.visible, 3);
  const labelTicket = e.scenes.preload(e.assets.bundle('BundleMain').resolve('label'));
  await labelTicket.ready;
  const copy = e.scenes.instantiate(labelTicket, { ...runtime, parent: active.nodes.get(2),
    overrides: [{ index: 2, field: '_N$string', value: 'copy' }] });
  assert.equal(copy.root.read(Label).text, 'copy');
  assert.equal(original[2]._N$string, 'Label');
  assert.equal(e.assets.stats().owners, 2);
  e.scenes.unload();
  e.step();
  assert.equal(e.assets.stats().owners, 0);
  assert.equal(e.world.pool(Texture).size, 0);
  e.dispose();
});

test('invalid nested override rolls back the staged tree and preserves the old scene and listener', async () => {
  const e = new Engine();
  e.assets.register({ kind: 'scene', uuid: 'A', value: scene('A') })
    .register({ kind: 'prefab', uuid: 'leaf', value: prefab })
    .register({ kind: 'prefab', uuid: 'branch', value: prefab, instances: [{ parent: 1, prefab: 'leaf' }] });
  for (const [uuid, field] of [['bad', '_parent'], ['ok', '_name']]) {
    e.assets.register({ uuid, kind: 'scene', value: scene(uuid), instances: [
      { parent: 1, prefab: 'branch', overrides: [{ index: 1, field, value: 'overridden' }] }] });
  }
  const current = await e.scenes.load('A');
  const target = new EventTarget();
  let fired = 0;
  e.scenes.listen(target, 'test', () => ++fired);
  await assert.rejects(e.scenes.load('bad'), /Invalid Prefab override/);
  target.dispatchEvent(new Event('test'));
  assert.equal(e.scenes.current, current);
  assert.deepEqual([...e.world.query(Hierarchy)], [current.root.id]);
  assert.equal(e.assets.stats().owners, 1);
  const next = await e.scenes.load('ok');
  e.step();
  target.dispatchEvent(new Event('test'));
  assert.equal(fired, 1);
  assert.equal(next.prefabs[0].root.read(Hierarchy).name, 'overridden');
  assert.equal(next.prefabs[0].prefabs[0].root.read(Hierarchy).parent, next.prefabs[0].root.id);
  assert.equal(prefab[1]._name, 'nested');
  e.dispose();
});

test('per-scene delivery checks generation again at Commit and rejects stale or failed writes', async () => {
  const e = new Engine();
  e.assets.register({ kind: 'scene', uuid: 'A', value: scene('A') });
  const current = await e.scenes.load('A');
  const node = e.node('', current.root);
  let complete;
  const old = e.scenes.deliver(node, new Promise(ok => { complete = ok; }), () => assert.fail('old write'));
  node.destroy();
  e.step();
  const replacement = e.node('', current.root);
  complete(1);
  await old;
  const apply = (n, v) => n.setPosition(v, 0);
  await e.scenes.deliver(replacement, Promise.reject(new Error('missing')), () => assert.fail('failed write'));
  await e.scenes.deliver(replacement, Promise.resolve(7), apply);
  e.advance(0);
  assert.equal(replacement.read(Local).x, 0);
  e.stepOnce();
  assert.equal(replacement.read(Local).x, 7);
  assert.deepEqual(e.syncPoints.find(p => p.system === 'SceneDelivery').deliveries.map(r => r.reason),
    ['stale-entity', 'failed', 'applied']);
  e.dispose();
});

test('100 A-B-A rounds hold the warm watermarks, reject late results and leave no resources after unload', async () => {
  const report = await switches(100);
  assert.deepEqual(report.final, report.warm);
  assert.equal(report.switches, 200);
  assert.equal(report.final.entities, 7);
  assert.equal(report.final.refs, 4);
  assert.equal(report.final.rgbaBytes, 32);
  assert.deepEqual(report.dropped, ['stale-scene', 'stale-request']);
  assert.equal(report.unloaded.entities, 0);
  assert.deepEqual(report.unloaded.assets, { loaded: 0, owners: 0, jobs: 0 });
});

test('engine disposal releases active scripts and nodes once without running queued writes', async () => {
  const e = new Engine(), calls = [];
  const Type = e.scripts.register({ importer: 'javascript', uuid: 'acd12345-5678-4321-8765-123456789012' },
    cc => cc.Class({ extends: cc.Component, onDisable() { calls.push('disable'); }, onDestroy() { calls.push('destroy'); } }));
  e.assets.register({ kind: 'scene', uuid: 'A', value: scene('A') });
  const active = await e.scenes.load('A');
  active.root.addComponent(Type);
  e.world.defer(() => assert.fail('queued work during disposal'));
  e.dispose();
  e.dispose();
  assert.deepEqual(calls, ['disable', 'destroy']);
  assert.equal(e.world.pool(Hierarchy).size, 0);
  assert.equal(e.assets.stats().loaded, 0);
});
