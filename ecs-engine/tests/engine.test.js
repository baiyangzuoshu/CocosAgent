import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Engine, World, Schedule, component, HeadlessDevice, Local, Inherited, Transform,
  Hierarchy, Texture, Sprite, Quad, Rect, Camera } from '../src/index.js';
import { MAX_BATCH } from '../src/render.js';
import { importCreator, spriteFrames } from '../src/creator.js';

const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-5, a + ' != ' + b);
const sample = path => readFile(new URL('../../2.4NewProject/assets/' + path, import.meta.url), 'utf8').then(JSON.parse);

test('sparse join, column growth, swap removal, deferred mutation and generation checks', () => {
  const w = new World(), A = component('A', { n: 0, name: '' }), B = component('B');
  const ids = Array.from({ length: 200 }, (_, i) => {
    const e = w.create();
    w.set(e, A, { n: i, name: 'N' + i });
    if (i % 2) w.set(e, B);
    return e;
  });
  assert.equal([...w.query(A, B)].length, 100);
  assert.throws(() => { for (const id of w.query(B)) w.destroy(id); }, /Structural/);
  for (const id of w.query(A, B)) w.defer(() => w.destroy(id));
  w.flush();
  for (const [i, id] of ids.entries()) {
    if (i % 2 === 0) assert.deepEqual(w.get(id, A), { n: i, name: 'N' + i });
    else assert.equal(w.has(id, A), false);
  }
  for (let i = 0; i < 100; ++i) w.set(w.create(), A);
  assert.throws(() => w.set(ids[199], A), /Stale/);
  assert.equal(w.get(ids[199], A), undefined);
  assert.equal([...w.query(A)].length, 200);
});

test('DAG resolves dependencies and rejects cycles, duplicate producers and bad references', () => {
  const s = new Schedule();
  s.add('show', { reads: ['pose'] }, () => {}).add('pose', { writes: ['pose'] }, () => {});
  assert.deepEqual(s.compile(), ['pose', 'show']);
  s.add('extra', { after: ['show'], before: ['pose'] }, () => {});
  assert.throws(() => s.compile(), /cycle/);
  assert.throws(() => new Schedule().add('A', { after: ['Z'] }).compile(), /Unknown/);
  assert.throws(() => new Schedule().add('A', { writes: ['x'] }).add('B', { writes: ['x'] }).compile(), /Multiple/);
});

test('world pose propagates by depth, opacity independently, reparenting invalidates only the subtree', () => {
  const e = new Engine();
  const p = e.node('P').setPosition(40, 50).setAngle(90).setScale(2, 3).setOpacity(128);
  const c = e.node('C', p).setPosition(2, 4).setOpacity(128);
  const s = e.node('S', c).setSize(10, 8).setAnchor(0, 0).sprite(e.texture('x', {}));
  const other = e.node('O');
  e.step();
  const t = c.read(Transform);
  close(t.tx, 28); close(t.ty, 54);
  const q = s.read(Quad);
  close(q.left, 4); close(q.top, 74);
  close(c.read(Inherited).alpha, (128 / 255) ** 2);
  assert.equal(e.step().transforms, 0);
  p.setOpacity(0);
  assert.equal(e.step().transforms, 0);
  assert.equal(e.stats.inherited, 3);
  assert.equal(s.read(Inherited).alpha, 0);
  p.setAngle(0);
  assert.equal(e.step().transforms, 3);
  assert.equal(e.stats.quads, 1);
  assert.throws(() => p.setParent(s), /cycle/);
  assert.throws(() => c.setParent(new Engine().node('foreign')), /parent/);
  c.setParent(other);
  assert.equal(e.step().transforms, 2);
  close(c.read(Transform).tx, 2);
  close(c.read(Inherited).alpha, 128 / 255);
  other.setActive(false);
  e.step();
  assert.equal(s.read(Inherited).active, 0);
});

test('2.4.15 lesson 56 scene, two different orders, three contiguous batches and static reuse', () => {
  const e = new Engine(), root = e.node('Canvas');
  const h1 = e.texture('H1', {}), h2 = e.texture('H2', {});
  const a = e.node('A', root).sprite(h1);
  const b = e.node('B', root).setZ(1).sprite(h2);
  const a2 = e.node('A2', a).setZ(100).sprite(h2);
  const a1 = e.node('A1', a).setZ(-100).sprite(h1);
  const b1 = e.node('B1', b).sprite(h1);
  e.node('camera').camera();
  assert.equal(e.step().drawCalls, 3);
  const view = e.frame.views[0];
  assert.deepEqual(view.visible, [a.id, a1.id, a2.id, b.id, b1.id]);
  assert.deepEqual(view.batches.map(x => [x.first, x.count]), [[0, 2], [2, 2], [4, 1]]);
  assert.equal(e.step().uploadBytes, 0);
  assert.equal(e.stats.drawCalls, 3);
  a.setPosition(1, 2);
  assert.equal(e.step().transforms, 3);
  b.setZ(-1);
  e.step();
  assert.deepEqual(e.frame.views[0].visible, [b.id, b1.id, a.id, a1.id, a2.id]);
  a.removeSprite();
  e.step();
  assert.equal(e.frame.views[0].visible.length, 4);
  assert.equal(e.world.pool(Sprite).size, 4);
});

test('view mask, offscreen culling, zoom, rotated picking and blend boundaries', () => {
  const e = new Engine({ width: 100, height: 100 }), t = e.texture('shared', {});
  const cam = e.node('left').camera({ mask: 1 });
  const other = e.node('right').camera({ mask: 2, clear: 0 });
  const a = e.node('A').setSize(40, 40).sprite(t);
  const b = e.node('B').setSize(20, 20).setAngle(45).sprite(t, { additive: 1 });
  const c = e.node('C').setGroup(1).setPosition(22, 22).sprite(t);
  e.node('offscreen').setPosition(-200, 0).sprite(t);
  assert.equal(e.step().culled, 1);
  assert.equal(e.stats.drawCalls, 3);
  assert.deepEqual(e.frame.views[1].visible, [c.id]);
  assert.equal(e.pick(50, 50).id, b.id);
  assert.equal(e.pick(62, 62).id, a.id);
  assert.equal(e.pick(0, 0), null);
  other.setActive(false);
  cam.setAngle(90).setPosition(20, 0).camera({ zoom: 2 });
  e.step();
  assert.equal(e.pick(50, 90).id, b.id);
  assert.equal(e.frame.views.length, 1);
  assert.equal(cam.read(Camera).zoom, 2);
});

test('asset ownership, deferred recursive destruction, motion and stale decode after slot reuse', async () => {
  const drops = [], jobs = [];
  class Device extends HeadlessDevice { destroyTexture(handle) { drops.push(handle); } }
  const e = new Engine({ device: new Device(), decode: () => new Promise(resolve => jobs.push(resolve)) });
  const t = e.texture('test', {}), p = e.node('P').sprite(t);
  const child = e.node('C', p).sprite(t).motion({ dy: 10 });
  const other = e.node('O').sprite(t);
  e.step(0.25);
  assert.equal(child.read(Local).y, 10);
  p.destroy();
  assert.equal(child.alive, true);
  e.step();
  assert.equal(child.alive, false);
  assert.equal(e.world.get(t, Texture).refs, 1);
  other.destroy();
  e.step();
  assert.equal(drops.length, 1);
  const old = e.texture('unloaded.png'), late = e.node('temp').sprite(old);
  e.step();
  await Promise.resolve();
  late.destroy();
  e.step();
  assert.equal(e.world.alive(old), false);
  const next = e.texture('new', { fresh: true });
  jobs[0]({ old: true });
  await new Promise(resolve => setImmediate(resolve));
  e.step();
  assert.equal(e.world.get(next, Texture).gpu.pixels.fresh, true);
  assert.throws(() => child.setAngle(0), /Stale/);
  e.dispose(); e.dispose();
  assert.equal(drops.length, 2);
});

test('error state retains failed request without drawing a bogus texture', async () => {
  const e = new Engine({ decode: async () => { throw new Error('Unresolved'); } });
  const t = e.texture('bad');
  e.node('camera').camera();
  e.node('image').sprite(t);
  await assert.rejects(e.textures.ready(), /Unresolved/);
  assert.equal(e.world.get(t, Texture).state, 'failed');
  assert.equal(e.step().visible, 0);
});

test('real 2.4.15 .fire, .meta trim, camera, and prefab imports', async () => {
  const e = new Engine({ decode: async url => ({ url }) });
  const records = await sample('Scene/helloworld.fire');
  const frames = spriteFrames(await Promise.all(['singleColor', 'HelloWorld'].map(async name => ({
    url: name, meta: await sample('Texture/' + name + '.png.meta')
  }))));
  const renderLabel = text => ({ text });
  const scene = importCreator(e, records, { frames, renderLabel });
  await e.textures.ready();
  assert.equal(e.step().visible, 3);
  const logo = scene.nodes.get(8);
  assert.equal(logo.read(Hierarchy).name, 'cocos');
  assert.equal(logo.read(Rect).width, 175);
  assert.equal(logo.read(Transform).ty, 370);
  assert.equal(logo.read(Sprite).u0, 44 / 256);
  assert.equal(logo.read(Sprite).v1, 240 / 256);
  assert.equal(e.frame.views[0].id, scene.nodes.get(3).id);
  assert.equal(scene.warnings.length, 1);
  assert.ok(scene.warnings[0].includes('280c3rsZJJKnZ9RqbALVwtK'));
  const copied = importCreator(e, await sample('BundleMain/label.prefab'), { parent: scene.nodes.get(2), renderLabel });
  assert.equal(e.step().visible, 4);
  assert.equal(copied.root.read(Transform).ty, 140);
  assert.equal(copied.root.read(Sprite).texture, scene.nodes.get(10).read(Sprite).texture);
  scene.root.destroy();
  assert.equal(e.step().visible, 0);
  assert.equal(e.world.pool(Texture).size, 0);
  records[2]._children.push({ __id__: 1 });
  assert.throws(() => importCreator(e, records), /cyclic/);
  assert.equal(e.world.pool(Hierarchy).size, 0);
});

test('widget anchors, mirrored scaling, relative offsets and cascading screen resize', () => {
  const e = new Engine({ width: 400, height: 200 });
  const canvas = e.node('Canvas').widget({ flags: 45, mode: 1 });
  const label = e.node('Label', canvas).setScale(-2, 1).setSize(20, 20).setAnchor(0, 0.5)
    .widget({ flags: 8 | 32 | 2, left: 0.1, right: 20, relative: 8, mid: 5 });
  e.step();
  assert.equal(canvas.read(Rect).width, 400);
  assert.equal(label.read(Rect).width, 170);
  assert.equal(label.read(Transform).tx, 380);
  assert.equal(label.read(Transform).ty, 105);
  e.resize(600, 300);
  e.step();
  assert.equal(label.read(Rect).width, 260);
  assert.equal(label.read(Transform).tx, 580);
  assert.equal(e.step().transforms, 0);
});

test('labels share rasterization, rerasterize only on content changes and release unused textures', () => {
  const e = new Engine();
  let calls = 0;
  const raster = text => { ++calls; return { text }; };
  const a = e.node('a').setSize(40, 20).label('A', { raster });
  const b = e.node('b').setSize(40, 20).label('A', { raster });
  e.step();
  assert.equal(calls, 1);
  assert.equal(a.read(Sprite).texture, b.read(Sprite).texture);
  a.label('B');
  b.setPosition(10, 5);
  e.step();
  assert.equal(calls, 2);
  assert.notEqual(a.read(Sprite).texture, b.read(Sprite).texture);
  b.label('');
  e.step();
  e.step();
  assert.equal(b.read(Sprite), undefined);
  assert.equal(e.world.pool(Texture).size, 1);
});

test('circle / oriented box contacts follow the parent, independently from alpha and rendering', () => {
  const e = new Engine();
  const p = e.node('P').setAngle(90).setOpacity(0);
  const circle = e.node('C', p).setScale(2, 0.25).collider({ radius: 1, offsetX: 5, layer: 1, mask: 2 });
  const box = e.node('B').setPosition(0, 10).setAngle(45)
    .collider({ shape: 'box', width: 10, height: 4, layer: 2, mask: 1, tag: 5 });
  const run = () => { e.step(); return e.contacts.events.map(event => event.type); };
  assert.deepEqual(run(), ['enter']);
  assert.deepEqual(run(), ['stay']);
  assert.equal(e.contacts.events[0].tagB, 5);
  p.setActive(false);
  assert.deepEqual(run(), ['exit']);
  p.setActive(true);
  box.setPosition(4, 6);
  assert.deepEqual(run(), []);
  box.setAngle(0).setPosition(6.5, 6.5);
  assert.deepEqual(run(), []); // inside expanded AABB but outside the rounded corner
  box.setPosition(6, 7);
  assert.deepEqual(run(), ['enter']);
  circle.destroy();
  assert.deepEqual(run(), ['exit']);
  assert.equal(e.world.alive(e.contacts.events[0].a), false);
  assert.deepEqual(run(), []);
});

test('rotated boxes with overlapping AABBs can be separated, masks can suppress contacts', () => {
  const e = new Engine();
  const config = { shape: 'box', width: 30, height: 1 };
  const a = e.node('A').collider(config).setAngle(45);
  const b = e.node('B').collider(config).setAngle(45).setPosition(2, -2);
  e.step();
  assert.equal(e.contacts.events.length, 0);
  b.setScale(-1, 1).setAngle(-45);
  e.step();
  assert.equal(e.contacts.events[0].type, 'enter');
  a.collider({ ...config, mask: 0 });
  e.step();
  assert.equal(e.contacts.events[0].type, 'exit');
});

test('batch index limit, no recursive traversal, identical writes do not invalidate the frame', () => {
  const e = new Engine(), t = e.texture('T', {});
  e.node('camera').camera();
  let node = null;
  for (let n = 0; n <= MAX_BATCH; ++n) node = e.node('N', node).sprite(t);
  assert.equal(e.step().drawCalls, 2);
  assert.deepEqual(e.frame.views[0].batches.map(b => b.count), [MAX_BATCH, 1]);
  node.setPosition(0, 0);
  assert.equal(e.step().uploadBytes, 0);
  assert.equal(e.stats.transforms, 0);
});
