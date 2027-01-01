import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Engine, ScriptInstances, scriptId, Hierarchy, Label, Local, Sprite, Texture } from '../src/index.js';
import { importCreator, saveCreator, restoreCreator, spriteFrames } from '../src/creator.js';
import { project, json, manifest, checkSources } from '../tools/trace-input.js';
import { scriptModule } from '../tools/script-module.js';

const hello = manifest.cases.find(c => c.id === 'hello');
const scene = await json(join(project, hello.scene)), prefab = await json(join(project, hello.prefab));
const scriptPath = join(project, 'assets/Script/HelloWorld.js');
const meta = await json(scriptPath + '.meta');
const source = await readFile(scriptPath, 'utf8');
const { default: install } = await import('data:text/javascript,' + encodeURIComponent(scriptModule(source)));
const frames = spriteFrames(await Promise.all(hello.textures.map(async url =>
  ({ url, meta: await json(join(project, url + '.meta')) }))));
const options = { path: hello.scene, frames, renderLabel: text => ({ text }) };
const runtime = () => new Engine({ width: 32, height: 32, decode: async url => ({ url }) });
const metadata = n => ({ importer: 'javascript', uuid: 'abcd0123-0123-4567-8912-' + String(n).padStart(12, '0') });
const ref = __id__ => ({ __id__ });
function component(records, node, type, props = {}) {
  const i = records.push({ __type__: type.id, node: ref(node), _enabled: true, ...props }) - 1;
  records[node]._components.push(ref(i));
  return i;
}

test('the actual 2.4.15 module maps via metadata, binds a live Label and drives the first frame', async () => {
  await checkSources();
  for (const text of [hello.expected.creator, '仅修改序列化字段']) {
    const e = runtime(), data = structuredClone(scene), calls = [];
    const Type = e.scripts.register(meta, install);
    assert.equal(scriptId(meta.uuid), hello.scriptType);
    for (const key of [Type.uuid, Type.id, scriptId(meta.uuid, 2)]) assert.equal(e.scripts.type(key), Type);
    e.scripts.onInvoke = (_, name) => calls.push(name);
    data[14].text = text;
    const result = importCreator(e, data, options);
    const actor = result.nodes.get(2), instance = result.instances.get(14), label = result.components.get(11);
    assert.equal(instance, actor.getComponent(Type));
    assert.deepEqual(actor.read(ScriptInstances).items, [instance]);
    assert.equal(instance.label, label);
    assert.equal(label, e.ref(result.nodes.get(10).id).getComponent(e.scripts.cc.Label));
    assert.equal(label.node.read(Label).text, text);
    await e.textures.ready();
    e.stepOnce();
    assert.equal(e.world.get(label.node.read(Sprite).texture, Texture).pixels.text, text);
    assert.equal(e.stats.visible, 3);
    actor.active = false;
    actor.active = true;
    e.stepOnce();
    assert.deepEqual(calls, ['onLoad', 'update', 'update']);
    assert.deepEqual(result.diagnostics, []);
    assert.equal(data[11]._string, 'Label');
    e.dispose();
  }
  await checkSources();
});

test('only explicitly registered modules run and unregistered diagnostics include source and field', () => {
  const e = runtime();
  assert.throws(() => e.scripts.register(meta, source), /module/);
  assert.throws(() => e.scripts.register({ ...meta, isPlugin: true }, install), /module/);
  assert.throws(() => e.scripts.register({ ...meta, uuid: '' }, install), /UUID/);
  const sceneA = importCreator(e, scene, options);
  assert.deepEqual(sceneA.diagnostics, [{ path: hello.scene, index: 14, field: '__type__', message: 'skipped ' + hello.scriptType }]);
  assert.equal(sceneA.components.get(11).string, 'Label');
  const damaged = structuredClone(scene);
  damaged[14].label = ref(999);
  assert.throws(() => importCreator(e, damaged, options), { path: hello.scene, index: 14, field: 'label' });
  const type = e.scripts.register(meta, install);
  assert.throws(() => e.scripts.register(meta, install), /Duplicate/);
  const sceneB = importCreator(e, scene, options);
  assert.equal(sceneB.instances.get(14).constructor, type);
  assert.equal(sceneA.components.get(11).string, 'Label');
  assert.equal(sceneB.components.get(11).string, hello.expected.creator);
  e.dispose();
});

test('missing and wrong-kind references after allocation roll back nodes, texture ownership, size and IDs', () => {
  const e = runtime();
  e.scripts.register(meta, install);
  const key = hello.textures[0], t = e.texture(key, {}), existing = e.node('old').sprite(t);
  const before = e.arrival;
  e.commands.set(existing, Local, { x: 99 });
  for (const label of [ref(99), ref(10), ref(9), { __uuid__: 'unknown' }]) {
    const data = structuredClone(scene);
    data[14].label = label;
    assert.throws(() => importCreator(e, data, { ...options, instanceId: 'attempt' }),
      { path: hello.scene, index: 14, field: 'label' });
    assert.deepEqual([...e.world.query(Hierarchy)], [existing.id]);
    assert.deepEqual([...e.world.query(Texture)], [t]);
    assert.equal(e.world.get(t, Texture).refs, 1);
    assert.equal(e.world.pool(ScriptInstances).size, 0);
    assert.equal(e.world.resolve('attempt/' + data[1]._id), undefined);
    assert.deepEqual([e.width, e.height, e.arrival], [32, 32, before]);
    assert.equal(e.commands.pending.length, 1);
  }
  e.step();
  assert.equal(existing.read(Local).x, 99);
  e.dispose();
});

test('owner, duplicate attachment and malformed node references are rejected with asset coordinates', () => {
  for (const [mutate, index, field] of [
    [data => { data[4].node = ref(1); }, 4, 'node'],
    [data => { data[2]._components.push(ref(14)); }, 2, '_components[3]'],
    [data => { data[2]._children[2] = ref(90); }, 2, '_children[2]'],
    [data => { data[3]._parent = ref(9); }, 3, '_parent']
  ]) {
    const e = runtime(), data = structuredClone(scene);
    mutate(data);
    assert.throws(() => importCreator(e, data, options), { index, field, path: hello.scene });
    assert.equal(e.world.pool(Hierarchy).size, 0);
    e.dispose();
  }
});

test('executionOrder sorts each activation and update phase, with all references ready in onLoad', () => {
  const e = runtime(), calls = [], data = structuredClone(prefab);
  function register(n, order) {
    return e.scripts.register(metadata(n), cc => cc.Class({
      extends: cc.Component, editor: { executionOrder: order },
      properties: { target: { type: cc.Component, default: null } },
      onLoad() { assert.equal(this.target.target.target, this); calls.push('load' + n); },
      onEnable() { calls.push('enable' + n); }, start() { calls.push('start' + n); },
      update(dt) { assert.equal(dt, 1 / 60); calls.push('update' + n); },
      lateUpdate() { calls.push('late' + n); }
    }));
  }
  const types = [register(1, 20), register(2, -20), register(3, 0)];
  const ids = types.map(type => component(data, 1, type));
  ids.forEach((id, i) => { data[id].target = ref(ids[(i + 1) % 3]); });
  const result = importCreator(e, data, options);
  e.stepOnce();
  assert.deepEqual(calls, ['load', 'enable', 'start', 'update', 'late'].flatMap(h => [2, 3, 1].map(n => h + n)));
  assert.equal(result.root.getComponent(types[0]).target, result.root.getComponent(types[1]));
  e.dispose();
});

test('disabled component loads on node activation, toggles do not repeat start, removal skips lateUpdate', () => {
  const e = runtime(), calls = [], data = structuredClone(prefab);
  const Type = e.scripts.register(metadata(1), cc => cc.Class({ extends: cc.Component,
    onLoad() { calls.push('load'); }, onEnable() { calls.push('enable'); }, start() { calls.push('start'); },
    update() { calls.push('update'); if (this.stop) this.destroy(); },
    lateUpdate() { calls.push('late'); }, onDisable() { calls.push('disable'); },
    onDestroy() { calls.push('destroy'); assert.ok(this.isValid); }
  }));
  data[1]._active = false;
  const i = component(data, 1, Type, { _enabled: false });
  const result = importCreator(e, data, options), instance = result.instances.get(i);
  e.step();
  assert.deepEqual(calls, []);
  result.root.active = true;
  e.step();
  assert.deepEqual(calls, ['load']);
  instance.enabled = true;
  e.step();
  instance.enabled = false;
  instance.enabled = true;
  instance.stop = true;
  e.step();
  assert.deepEqual(calls, ['load', 'enable', 'start', 'update', 'late', 'disable', 'enable', 'update', 'disable', 'destroy']);
  assert.ok(result.root.alive && !instance.isValid);
  assert.equal(result.root.getComponent(Type), null);
  assert.equal(result.root.read(ScriptInstances), undefined);
  e.dispose();
});

test('runtime attachment inside update starts at the tail, node deletion suppresses remaining callbacks', () => {
  const e = runtime(), events = [];
  const A = e.scripts.register(metadata(1), cc => cc.Class({
    extends: cc.Component, properties: { speed: 0 },
    onLoad() { events.push(this.speed); }, start() { events.push('start'); },
    update() { events.push('update'); this.node.destroy(); },
    lateUpdate() { events.push('late'); }, onDisable() { events.push('disable'); },
    onDestroy() { events.push('destroy'); }
  }));
  const n = e.node();
  e.onUpdate = () => { e.onUpdate = null; n.addComponent(A, { speed: 5 }); };
  e.step();
  assert.deepEqual(events, [5, 'start']);
  e.step();
  assert.deepEqual(events, [5, 'start', 'update', 'disable', 'destroy']);
  assert.ok(!n.alive);
  e.dispose();
});

test('two real Prefab instances isolate component and node references while retaining a shared texture', () => {
  const e = runtime(), data = structuredClone(prefab);
  const Type = e.scripts.register(metadata(2), cc => cc.Class({ extends: cc.Component, properties: {
    label: cc.Label, nodes: { type: [cc.Node], default: [] }, asset: null, list: { default: [] }
  } }));
  const i = component(data, 1, Type, { label: ref(2), nodes: [ref(1)], asset: { __uuid__: 'asset' } });
  const shared = {}, opts = { ...options, assets: new Map([['asset', shared]]) };
  const a = importCreator(e, data, opts), b = importCreator(e, data, opts);
  e.step();
  const first = a.instances.get(i), second = b.instances.get(i);
  assert.equal(first.nodes[0], a.root);
  assert.equal(second.nodes[0], b.root);
  assert.equal(first.asset, shared);
  first.list.push(1);
  assert.deepEqual(second.list, []);
  const t = a.root.read(Sprite).texture;
  assert.equal(t, b.root.read(Sprite).texture);
  assert.equal(e.world.get(t, Texture).refs, 2);
  first.label.string = 'only A';
  e.step();
  assert.equal(second.label.string, 'Label');
  assert.equal(e.world.get(t, Texture).refs, 1);
  assert.notEqual(a.root.read(Sprite).texture, t);
  assert.deepEqual(saveCreator(a).records[i].asset, { __uuid__: 'asset' });
  first.label = second.label;
  assert.throws(() => saveCreator(a), /External component/);
  a.root.destroy();
  e.step();
  assert.ok(!first.isValid && second.isValid && e.world.alive(t));
  e.dispose();
});

test('JSON round trip preserves stable IDs, edited script references, order, transforms and runtime attachments', () => {
  const e = runtime(), data = structuredClone(scene);
  const Hello = e.scripts.register(meta, install);
  const Peer = e.scripts.register(metadata(3), cc => cc.Class({
    extends: cc.Component, properties: { nodeRef: cc.Node, script: { type: Hello, default: null } }
  }));
  const asset = importCreator(e, data, options);
  const actor = asset.nodes.get(2), logo = asset.nodes.get(8), background = asset.nodes.get(5);
  asset.instances.get(14).text = 'round trip';
  logo.setPosition(7, 8).setAngle(31).setParent(background);
  background.setZ(-3);
  const peer = actor.addComponent(Peer, { nodeRef: e.ref(logo.id), script: asset.instances.get(14) });
  peer.enabled = false;
  e.step();
  const ids = () => e.tree.draw.map(id => e.world.persistentId(id));
  const expected = ids(), saved = JSON.parse(JSON.stringify(saveCreator(asset)));
  assert.deepEqual(scene, data);
  asset.root.destroy();
  e.step();
  const loaded = restoreCreator(e, saved, options);
  e.step();
  assert.deepEqual(ids(), expected);
  assert.notEqual(loaded.root.id, asset.root.id);
  const rebound = loaded.nodes.get(2).getComponent(Peer);
  assert.equal(rebound.enabled, false);
  assert.equal(rebound.nodeRef, loaded.nodes.get(8));
  assert.equal(rebound.script, loaded.instances.get(14));
  assert.equal(rebound.nodeRef.read(Local).angle, 31);
  assert.equal(rebound.nodeRef.read(Hierarchy).parent, loaded.nodes.get(5).id);
  assert.equal(rebound.script.label.string, 'round trip');
  assert.deepEqual(saveCreator(loaded).records[14].label, ref(11));
  e.dispose();
});
