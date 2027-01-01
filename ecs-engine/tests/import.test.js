// Negative import cases are in-memory variants. Leave Creator assets and UUIDs intact.
import test from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { Engine, Camera, Collider, Hierarchy, Label, Sprite, Widget } from '../src/index.js';
import { importCreator, spriteFrames } from '../src/creator.js';
import { json, manifest, project } from '../tools/trace-input.js';

const hello = manifest.cases.find(c => c.id === 'hello');
const scene = await json(join(project, hello.scene));
const entries = await Promise.all(hello.textures.map(async url => ({ url, meta: await json(join(project, url + '.meta')) })));

function variant(change, options = {}) {
  const data = structuredClone(scene), textures = structuredClone(entries);
  change(data, textures);
  const engine = new Engine({ width: 32, height: 32 });
  const result = importCreator(engine, data, { frames: spriteFrames(textures, { legacy: true }),
    legacyColliders: true, renderLabel: () => ({}), ...options });
  const node = name => result.nodes.get(data.findIndex(x => x._name === name));
  return { engine, node, warned: message => result.warnings.some(w => w.includes(message)) };
}

test('invalid scene type, component owner, cyclic child and rotated frame fail before creating any node', () => {
  const e = new Engine();
  assert.throws(() => importCreator(e, [{}]), /Expected/);
  const bad = structuredClone(scene);
  bad[4].node.__id__ = 2;
  assert.throws(() => importCreator(e, bad), /Invalid component on 3/);
  const cyclic = structuredClone(scene);
  cyclic[2]._children.push({ __id__: 1 });
  assert.throws(() => importCreator(e, cyclic), /cyclic/);
  assert.equal(e.world.pool(Hierarchy).size, 0);
  const rotated = structuredClone(entries);
  rotated[1].meta.subMetas.HelloWorld.rotated = true;
  assert.throws(() => spriteFrames(rotated, { legacy: true }), /Unsupported frame/);
  e.dispose();
});

test('Canvas applies design size, perspective or render target and custom widget targets are skipped', () => {
  for (const camera of [{ _ortho: false }, { _targetTexture: { __uuid__: 'test-only' } }]) {
    const { node, engine, warned } = variant(data => {
      Object.assign(data[4], camera);
      data[6]._target = { __id__: 2 };
    });
    assert.deepEqual([engine.width, engine.height], [960, 640]);
    assert.equal(node('Main Camera').read(Camera), undefined);
    assert.equal(node('background').read(Widget), undefined);
    assert.ok(warned('unsupported camera') && warned('custom widget target'));
    engine.dispose();
  }
});

test('M0 legacy Sprite rejects missing UUID, bordered slice, tiled and untrimmed modes without creating a fallback', () => {
  for (const [change, warning] of [
    [data => { data[7]._spriteFrame = null; }, 'unresolved SpriteFrame'],
    [(data, textures) => { textures[0].meta.subMetas.singleColor.borderTop = 1; }, 'unsupported sprite mode'],
    [data => { data[7]._type = 2; }, 'unsupported sprite mode'],
    [data => { data[7]._isTrimmedMode = false; }, 'unsupported sprite mode']
  ]) {
    const { node, engine, warned } = variant(change);
    assert.ok(warned(warning));
    assert.equal(node('background').read(Sprite), undefined);
    assert.ok(node('cocos').read(Sprite));
    engine.dispose();
  }
});

test('disabled components are skipped and a missing Label rasterizer gives a separate diagnostic', () => {
  const { node, engine, warned } = variant(data => {
    data[9]._enabled = false;
    data[14]._enabled = false;
  }, { renderLabel: null });
  assert.equal(node('cocos').read(Sprite), undefined);
  assert.equal(node('label').read(Label), undefined);
  assert.ok(!warned('skipped ' + hello.scriptType));
  assert.ok(warned('cc.Label requires a rasterizer'));
  engine.dispose();
});

test('M0 legacy CircleCollider and BoxCollider preserve offsets, sizes and tags, the second collider is ignored', () => {
  const { node, engine, warned } = variant(data => {
    const attach = (id, values) => {
      const index = data.push({ ...values, node: { __id__: id } }) - 1;
      data[id]._components.push({ __id__: index });
    };
    attach(5, { __type__: 'cc.CircleCollider', _radius: 7, _offset: { x: 3, y: 4 }, tag: 5 });
    attach(5, { __type__: 'cc.BoxCollider' });
    attach(8, { __type__: 'cc.BoxCollider', _size: { width: 18, height: 24 }, tag: 9 });
  });
  const circle = node('background').read(Collider), box = node('cocos').read(Collider);
  assert.deepEqual([circle.shape, circle.radius, circle.offsetX, circle.offsetY, circle.tag], ['circle', 7, 3, 4, 5]);
  assert.deepEqual([box.shape, box.width, box.height, box.tag], ['box', 18, 24, 9]);
  assert.ok(warned('multiple colliders on one node'));
  engine.dispose();
});
