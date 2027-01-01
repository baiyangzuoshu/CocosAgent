import test from 'node:test';
import assert from 'node:assert/strict';
import { Engine, Sprite, Camera, Mask, Texture, Quad } from '../src/index.js';
import { spriteParts, textureUV } from '../src/sprite-geometry.js';
import { spriteFrames, importCreator } from '../src/creator.js';
import { MAX_BATCH } from '../src/render.js';

const solid = n => ({ width: 1, height: 1, data: new Uint8Array([n, 0, 0, 255]) });
function strip(options) {
  const e = new Engine({ rendering: options });
  const camera = e.node().camera(), texture = e.texture('a', solid(255));
  const nodes = Array.from({ length: 6 }, (_, i) => e.node().setPosition(i * 10, 0).setSize(8, 8).sprite(texture));
  e.step();
  return { e, camera, texture, nodes };
}

test('vertex writes merge only contiguous slots, unchanged bytes and camera-only changes are skipped', () => {
  const { e, camera, nodes } = strip();
  assert.equal(e.stats.uploadBytes, 768);
  const before = e.frame.vertices.slice(0, 192);
  nodes[2].set(Sprite, { color: 0x121234 });
  assert.equal(e.step().uploadBytes, 128);
  assert.deepEqual(e.frame.ranges, [{ offset: 256, bytes: 128 }]);
  assert.deepEqual(e.frame.changes, { geometry: 0, color: 1, uv: 0, material: 0, binding: 0, visible: false, camera: false });
  const changed = e.frame.vertices.slice(0, 192);
  for (const [i, f] of before.entries()) if (changed[i] !== f) assert.ok(i >= 64 && i < 96 && i % 8 >= 4);
  nodes[1].set(Sprite, { u0: 0.25 });
  nodes[2].setPosition(21, 0);
  nodes[4].setOpacity(150);
  assert.equal(e.step().uploadBytes, 384);
  assert.deepEqual(e.frame.ranges, [{ offset: 128, bytes: 256 }, { offset: 512, bytes: 128 }]);
  assert.deepEqual([e.frame.changes.uv, e.frame.changes.geometry, e.frame.changes.color], [1, 1, 1]);
  camera.camera({ zoom: 1.1 });
  assert.equal(e.step().uploadBytes, 0);
  assert.ok(e.frame.changes.camera && !e.frame.changes.visible);
  nodes.at(-1).setActive(false);
  assert.equal(e.step().uploadBytes, 0);
  assert.ok(e.frame.changes.visible);
  assert.equal(e.frame.count, 5);
  assert.equal(e.step().uploadBytes, 0);
  assert.deepEqual(e.frame.ranges, []);
  e.dispose();
});

test('material, blend and texture-slot splits describe real contiguous intervals', () => {
  const { e, nodes } = strip({ textureSlots: 2 });
  e.renderer.material('mono', { shader: 'gray' });
  nodes[1].sprite(e.texture('b', solid(100)));
  nodes[2].sprite(e.texture('c', solid(50)));
  nodes[3].set(Sprite, { additive: 1 });
  nodes[4].set(Sprite, { material: 'mono' });
  nodes[5].set(Sprite, { material: 'mono' });
  e.step();
  const batches = e.frame.views[0].batches;
  assert.deepEqual(batches.map(b => [b.first, b.count, b.reason]), [
    [0, 2, 'view-start'], [2, 1, 'texture-limit'], [3, 1, 'blend'], [4, 2, 'material']]);
  assert.equal(e.frame.stride, 9);
  assert.equal(e.frame.vertices[4 * 9 + 8], 1);
  assert.equal(e.frame.vertices[8 * 9 + 8], 0);
  assert.equal(e.assets.explainTexture(nodes[1].read(Sprite).texture).batches.length, 1);
  assert.throws(() => e.renderer.material('bad', { shader: 'unregistered' }), /Invalid shader/);
  e.dispose();
});

test('tessellation covers clipped tiles, small slices, negative fill, radial fill and rotated UVs', () => {
  const build = patch => spriteParts({ ...Sprite.defaults, frameWidth: 10, frameHeight: 8, ...patch }, { width: 15, height: 10 });
  const tiles = build({ mode: 'tiled' });
  assert.equal(tiles.length, 4);
  assert.deepEqual(tiles[3][3], [1, 1, 0.5, 0.25]);
  const slices = build({ mode: 'sliced', left: 10, right: 10, top: 8, bottom: 8 });
  assert.equal(slices.length, 9);
  assert.equal(slices[4][3][0], slices[4][0][0]);
  const fill = build({ mode: 'filled', fillType: 1, fillStart: 0.75, fillRange: -0.5 });
  assert.deepEqual(fill[0][0], [0, 0.25, 0, 0.25]);
  assert.deepEqual(fill[0][3], [1, 0.75, 1, 0.75]);
  assert.deepEqual(build({ mode: 'filled', fillRange: 0 }), []);
  assert.ok(build({ mode: 'filled', fillRange: 0.5, fillType: 2 }).length > 1);
  const original = build({ trimmed: 0, rawWidth: 20, rawHeight: 16, offsetX: -5, offsetY: 4 });
  assert.deepEqual(original[0][0], [0, 0.5, 0, 0]);
  const frame = { ...Sprite.defaults, rotated: 1 };
  assert.deepEqual(textureUV(frame, 0, 1), [1, 0]);
  assert.deepEqual(textureUV(frame, 1, 0), [0, 1]);
});

test('default Creator importer supports rotated frames, sliced, tiled, filled, untrimmed and rectangular masks', () => {
  const frames = spriteFrames([{ url: 'tex', meta: { width: 32, height: 16, subMetas: {
    sample: { importer: 'sprite-frame', uuid: 'f', width: 8, height: 4, rotated: true, borderLeft: 2 }
  } } }]);
  assert.deepEqual(frames.get('f').uv, { u0: 0, v0: 0, u1: 0.125, v1: 0.5 });
  const e = new Engine();
  for (const [type, mode] of ['simple', 'sliced', 'tiled', 'filled'].entries()) {
    const records = [{ __type__: 'cc.Prefab', data: { __id__: 1 } },
      { __type__: 'cc.Node', _components: [{ __id__: 2 }, { __id__: 3 }] },
      { __type__: 'cc.Sprite', _type: type, _spriteFrame: { __uuid__: 'f' }, _isTrimmedMode: false },
      { __type__: 'cc.Mask', _type: 0 }];
    const { root, warnings } = importCreator(e, records, { frames });
    assert.deepEqual(warnings, []);
    assert.equal(root.read(Sprite).mode, mode);
    assert.equal(root.read(Sprite).rotated, 1);
    assert.equal(root.read(Sprite).trimmed, 0);
    assert.ok(root.read(Mask).enabled);
  }
  e.dispose();
});

test('mask geometry survives Sprite removal and stack unwinds before the next sibling', () => {
  const e = new Engine(), t = e.texture('T', solid(255));
  e.node().camera();
  const a = e.node().setSize(40, 20).mask().sprite(t), b = e.node('', a).setSize(15, 40).mask();
  e.node('', b).setSize(100, 100).sprite(t);
  e.node().setPosition(80, 0).sprite(t);
  a.removeSprite();
  e.step();
  assert.ok(a.read(Quad));
  assert.deepEqual(e.frame.views[0].batches.map(x => [x.kind, x.depth]), [
    ['mask-in', 0], ['mask-in', 1], ['draw', 2], ['mask-out', 2], ['mask-out', 1], ['draw', 0]]);
  assert.equal(e.pick(490, 320), null);
  assert.ok(e.pick(480, 320));
  e.dispose();
});

test('render-target passes order dependencies, reject feedback and release shared handles on destruction', () => {
  const e = new Engine(), x = e.renderTarget('x', 64, 32), y = e.renderTarget('y', 64, 32);
  const last = e.node().camera({ mask: 4, depth: -1 });
  const mid = e.node().camera({ mask: 2, target: y });
  const first = e.node().camera({ mask: 1, target: x });
  const src = e.node().sprite(e.texture('source', solid(200)));
  e.node().setGroup(1).sprite(x);
  e.node().setGroup(2).sprite(y);
  e.step();
  assert.deepEqual(e.frame.passes.map(pass => pass.camera), [first.id, mid.id, last.id]);
  assert.deepEqual(e.frame.passes.map(pass => pass.writes), [x, y, 'canvas']);
  src.sprite(y);
  assert.throws(() => e.step(), /pass cycle/);
  src.removeSprite();
  last.camera({ target: x });
  assert.throws(() => e.step(), /Multiple writers/);
  last.camera({ target: 0 });
  e.step();
  assert.equal(last.read(Camera).target, 0);
  for (const id of e.world.query(Quad)) e.ref(id).destroy();
  first.destroy();
  mid.destroy();
  e.step();
  assert.equal(e.world.pool(Texture).size, 0);
  e.dispose();
});

test('a single tiled sprite splits at the UInt16 limit and recovery forces the full active range', () => {
  const e = new Engine({ width: 64, height: 32 });
  e.node().camera();
  const item = e.node().setSize(MAX_BATCH + 1, 1).sprite(e.texture('tile', solid(4)), { mode: 'tiled' });
  e.step();
  assert.deepEqual(e.frame.views[0].batches.map(b => [b.count, b.reason]), [[MAX_BATCH, 'view-start'], [1, 'index-limit']]);
  item.setPosition(2, 3);
  assert.equal(e.step().uploadBytes, 128 * (MAX_BATCH + 1));
  assert.ok(e.frame.reusedBatches);
  assert.equal(e.frame.changes.geometry, MAX_BATCH + 1);
  assert.deepEqual(e.frame.views[0].batches.map(b => b.count), [MAX_BATCH, 1]);
  e.frame.revision = '';
  e.frame.forceUpload = true;
  assert.equal(e.step().uploadBytes, 128 * (MAX_BATCH + 1));
  assert.equal(e.frame.reusedBatches, false);
  e.dispose();
});

test('pose-only frames match a fresh batch for multiple cameras, masks, layers and multipart sprites', () => {
  function create(reuseBatches) {
    const { e, nodes, camera, texture } = strip({ reuseBatches, textureSlots: 2 });
    e.node().camera({ zoom: 1.25, depth: 1 });
    const mask = e.node().setSize(64, 64).mask();
    nodes[0].setParent(mask).sprite(texture, { mode: 'tiled', frameWidth: 3, frameHeight: 3 });
    nodes[1].setParent(mask).sprite(texture, { mode: 'sliced', left: 1, top: 1 });
    nodes[2].sprite(e.texture('other', solid(7)), { mode: 'filled', fillType: 2, fillRange: 0.65 });
    return { e, nodes, camera, mask };
  }
  const fast = create(true), reference = create(false);
  const draw = ({ e }) => {
    const stats = e.stepOnce(), { vertices, count, stride, views, ranges, changes } = e.frame;
    const batches = views.map(v => v.batches.map(b => [b.first, b.count, b.depth, b.kind, b.reason, b.keys.length]));
    return { stats, vertices: vertices.slice(0, count * stride * 4), ranges, changes, batches };
  };
  const compare = (action, expected) => {
    action(fast);
    action(reference);
    assert.deepEqual(draw(fast), draw(reference));
    assert.equal(fast.e.frame.reusedBatches, expected);
    assert.equal(reference.e.frame.reusedBatches, false);
  };
  compare(() => {}, false);
  compare(({ mask }) => mask.setAngle(45), true);
  compare(({ nodes }) => nodes[2].setScale(-1, 1.5), true);
  compare(({ nodes }) => nodes[1].setSize(10, 14), false);
  compare(({ mask }) => mask.setPosition(7, 11), true);
  compare(({ nodes }) => nodes[0].set(Sprite, { color: 0x57e7ab }), false);
  compare(({ nodes }) => nodes[3].setPosition(420, 0), false);
  compare(({ nodes }) => nodes[3].setPosition(421, 0), true);
  compare(({ nodes }) => nodes[3].setPosition(900, 0), false);
  compare(({ nodes }) => nodes[3].setPosition(30, 0), false);
  compare(({ camera }) => camera.camera({ zoom: 1.1 }), false);
  compare(({ mask }) => mask.mask(false), false);
  compare(({ nodes }) => nodes[4].setZ(-1), false);
  compare(({ e }) => e.renderer.material('default', { shader: 'gray' }), false);
  compare(({ nodes }) => nodes[5].setPosition(51, 2), true);
  fast.e.dispose();
  reference.e.dispose();
});
