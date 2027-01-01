import test from 'node:test';
import assert from 'node:assert/strict';
import { component, World, Engine, Schedule, Hierarchy, Local, Sprite, Texture, Transform,
  Inherited, Camera, Style, Quad, Motion, Rect, Label, Widget, Collider } from '../src/index.js';

const A = component('A', { value: 0, name: '' });
const B = component('B', { value: 0 });
const C = component('C', { value: 0 });
const types = [A, B, C];
const Link = component('Link', { target: 0, enabled: true, label: '', marker: 0, handle: null },
  { id: 'test.link.v1', entities: ['target'], transient: ['marker'] });
const sorted = ids => [...ids].sort((x, y) => x - y);
const empty = (reader, version) => assert.deepEqual(reader.read(), { version, added: [], changed: [], removed: [] });

test('definitions are immutable and component IDs do not depend on registration order', () => {
  const a = new World(), b = new World();
  a.register(A, Link, B).register(Link);
  b.register(B, A, Link);
  assert.equal(a.type('test.link.v1'), b.type(Link.id));
  assert.deepEqual(Link.fields.target, { type: 'entity', default: 0, serialize: 'persistentId' });
  assert.deepEqual(Link.fields.handle, { type: 'opaque', default: null, serialize: 'skip' });
  assert.equal(Link.fields.marker.serialize, 'skip');
  assert.throws(() => { Link.fields.target.type = 'number'; }, TypeError);
  assert.throws(() => { Link.defaults.target = 3; }, TypeError);
  assert.throws(() => a.pool(component('Other', {}, { id: Link.id })), /Duplicate component id/);
  assert.throws(() => a.register({ ...A }), /component definition/);
  assert.throws(() => component('Shared', { list: [] }), /Invalid default/);
  assert.throws(() => component('Bad', { scale: NaN }), /Invalid default/);
  assert.throws(() => component('Bad', { ref: 1 }, { entities: ['ref'] }), /Invalid default/);
  assert.throws(() => component('Bad', {}, { transient: ['unknown'] }), /unknown field/);
});

test('the engine registers all built-ins and serializes references by persistent ID only', () => {
  const engine = new Engine(), { world } = engine;
  for (const type of [Hierarchy, Local, Style, Transform, Inherited, Rect, Sprite, Camera, Quad,
    Motion, Widget, Label, Collider, Texture]) assert.equal(world.type(type.id), type);
  const parent = engine.node('same', null, 'scene.parent');
  const child = engine.node('same', parent, 'scene.child').setPosition(4, 5);
  const texture = engine.texture('tex', {});
  child.sprite(texture);
  world.identify(texture, 'asset.tex');
  engine.step();
  assert.equal(world.resolve('scene.child'), child.id);
  assert.equal(world.serialize(parent.id, Hierarchy).fields.parent, null);
  assert.deepEqual(world.serialize(child.id, Hierarchy), {
    entity: 'scene.child', type: 'Hierarchy', fields: { parent: 'scene.parent', z: 0, name: 'same' }
  });
  assert.equal(world.serialize(child.id, Sprite).fields.texture, 'asset.tex');
  assert.equal(world.serialize(child.id, Local).fields.x, 4);
  for (const type of [Transform, Inherited, Quad]) assert.equal(world.serialize(child.id, type), undefined);
  assert.equal(world.serialize(texture, Texture), undefined);
  assert.throws(() => world.create('scene.parent'), /Duplicate persistent ID/);
  assert.throws(() => world.identify(parent.id, 'other'), /already has/);
  assert.throws(() => world.create(''), /persistent ID/);
  child.destroy();
  engine.step();
  assert.equal(world.resolve('scene.child'), undefined);
  assert.equal(world.persistentId(child.id), undefined);
  assert.equal(world.resolve('asset.tex'), undefined);
  assert.notEqual(world.create('scene.child'), child.id);
  engine.dispose();
});

test('serialization rejects unbound or dangling targets, even after a slot is recycled', () => {
  const world = new World(), id = world.create(), target = world.create();
  world.set(id, Link, { target, label: 'a', marker: 99, handle: { gpu: 1 } });
  assert.throws(() => world.serialize(id, Link), /Missing persistent ID/);
  world.identify(id, 'origin');
  assert.throws(() => world.serialize(id, Link), /Unresolved persistent reference/);
  world.identify(target, 'target');
  assert.deepEqual(world.serialize(id, Link), {
    entity: 'origin', type: Link.id, fields: { target: 'target', label: 'a', enabled: true }
  });
  world.destroy(target);
  const replacement = world.create('target');
  assert.notEqual(replacement, target);
  assert.throws(() => world.serialize(id, Link), /Unresolved persistent reference/);
  assert.throws(() => world.set(id, Link, { target }), /Stale/);
  world.set(id, Link, { target: 0 });
  assert.equal(world.serialize(id, Link).fields.target, null);
});

test('two worlds cannot write each other’s slots, even after simultaneous reuse', () => {
  const a = new World(), b = new World();
  const seen = new Set();
  for (let i = 0; i < 128; i++) {
    const x = a.create(), y = b.create();
    assert.ok(x !== y && !seen.has(x) && !seen.has(y));
    seen.add(x); seen.add(y);
    a.set(x, A); b.set(y, A, { value: i });
    assert.equal(b.alive(x), false);
    assert.equal(b.get(x, A), undefined);
    assert.equal(b.has(x, A), false);
    assert.throws(() => b.set(x, A, { value: -1 }), /foreign/);
    assert.throws(() => b.remove(x, A), /foreign/);
    assert.throws(() => b.destroy(x), /foreign/);
    assert.throws(() => b.set(y, Link, { target: x }), /foreign/);
    assert.equal(b.has(y, Link), false);
    assert.equal(b.get(y, A).value, i);
    a.destroy(x); b.destroy(y);
    assert.throws(() => a.destroy(x), /Stale/);
    assert.throws(() => b.set(y, A), /Stale/);
  }
  assert.equal(seen.size, 256);
  const e = new Engine(), other = new Engine();
  const local = e.node('local'), foreign = other.node('foreign');
  assert.throws(() => local.set(Hierarchy, { parent: foreign.id }), /foreign/);
  assert.throws(() => local.sprite(other.texture('x', {})), /Unknown texture/);
  assert.throws(() => e.ref(foreign.id), /live node/);
  e.dispose(); other.dispose();
});

test('validation is atomic and scheduled failures name the system, entity, component and field', () => {
  const world = new World(), id = world.create();
  assert.throws(() => world.set(id, A, { value: Infinity }), /finite/);
  assert.throws(() => world.set(id, Link, { enabled: 1 }), /boolean/);
  assert.throws(() => world.set(id, A, { name: 1 }), /string/);
  assert.throws(() => world.set(id, A, { bad: 1 }), /Unknown field/);
  assert.equal(world.pool(A).size, 0);
  world.set(id, A, { value: 1 });
  const schedule = new Schedule().add('BadWrite', {}, () => world.set(id, A, { value: 2, name: 3 }));
  assert.throws(() => schedule.run({ world }), error => {
    assert.equal(error.system, 'BadWrite');
    assert.equal(error.worldId, world.id);
    assert.equal(error.entity, id);
    assert.equal(error.component, A.id);
    assert.equal(error.field, 'name');
    assert.ok(error.cause instanceof TypeError);
    assert.match(error.message, /BadWrite.*entity=.*component=A.*field=name/);
    return true;
  });
  assert.deepEqual(world.get(id, A), { value: 1, name: '' });
  assert.equal(world.pool(A).valueVersion, 0);
  let calls = 0;
  world.set(id, A, { get value() { return ++calls === 1 ? 4 : NaN; } });
  assert.equal(calls, 1);
  assert.equal(world.get(id, A).value, 4);
  assert.throws(() => world.set(id, A, { value: 5, get name() { throw new Error('bad getter'); } }), /bad getter/);
  assert.equal(world.get(id, A).value, 4);
});

test('two independent readers coalesce writes and detect removals, re-adds and slot reuse', () => {
  const world = new World(), pool = world.pool(A);
  const fast = world.watch(A), slow = world.watch(A);
  const x = world.create(), y = world.create();
  world.set(x, A, { name: 'x', value: 1 });
  world.set(y, A, { name: 'y' });
  const initial = { added: [x, y], changed: [], removed: [], version: 2 };
  assert.deepEqual(fast.read(), initial);
  assert.deepEqual(slow.read(), initial);
  world.set(x, A, { value: 2, name: 'xx' });
  world.set(x, A, { value: 3 });
  world.set(y, A, { value: 4 });
  const delta = { added: [], changed: [x, y], removed: [], version: 5 };
  assert.deepEqual(fast.read(), delta);
  world.set(x, A, { value: 3, name: 'xx' });
  empty(fast, 5);
  assert.equal(slow.version, 2);
  assert.deepEqual(slow.read(), delta);
  assert.deepEqual([pool.structuralVersion, pool.valueVersion], [2, 3]);
  world.remove(x, A);
  assert.deepEqual(fast.read(), { added: [], changed: [], removed: [x], version: 6 });
  assert.equal(pool.row(y), 0);
  world.set(x, A, { value: 1 });
  assert.deepEqual(slow.read(), { added: [x], changed: [], removed: [x], version: 7 });
  assert.deepEqual(fast.read(), { added: [x], changed: [], removed: [], version: 7 });
  world.destroy(y);
  const z = world.create();
  world.set(z, A);
  assert.deepEqual(fast.read(), { added: [z], changed: [], removed: [y], version: 9 });
  const fleeting = world.create();
  world.set(fleeting, A);
  world.destroy(fleeting);
  assert.deepEqual(slow.read(), { added: [z], changed: [], removed: [y], version: 11 });
  assert.equal(pool.valueVersion, 3);
  assert.equal(pool.structuralVersion, 8);
});

test('actual texture references and motion notify readers, identical writes remain silent', () => {
  const engine = new Engine(), { world } = engine;
  const texture = engine.texture('x', {});
  const node = engine.node('mover').motion({ dy: 10 });
  const t = world.watch(Texture), l = world.watch(Local);
  t.read(); l.read();
  node.sprite(texture);
  assert.deepEqual(t.read().changed, [texture]);
  node.sprite(texture);
  empty(t, t.version);
  engine.step(0.25);
  assert.deepEqual(l.read().changed, [node.id]);
  t.read();
  engine.step(0);
  empty(l, l.version);
  node.removeSprite();
  assert.deepEqual(t.read().changed, [texture]);
  engine.step(0);
  assert.deepEqual(t.read().removed, [texture]);
  engine.dispose();
});

test('derived UI revisions notify once without triggering a new write every frame', () => {
  const e = new Engine(), { world } = e;
  const n = e.node('title', null, 'title').widget({ flags: 45, mode: 2 }).label('Title', { raster: () => ({}) });
  const w = world.watch(Widget), l = world.watch(Label);
  e.step();
  w.read(); l.read();
  e.step();
  empty(w, w.version); empty(l, l.version);
  e.resize(320, 200);
  e.step();
  assert.deepEqual(w.read().changed, [n.id]);
  assert.deepEqual(l.read().changed, [n.id]);
  e.step();
  empty(w, w.version); empty(l, l.version);
  assert.ok(!('lastWidth' in world.serialize(n.id, Widget).fields));
  assert.ok(!('labelRev' in world.serialize(n.id, Label).fields));
  assert.ok(!('raster' in world.serialize(n.id, Label).fields));
  e.dispose();
});

test('cached joins depend on membership only, survive column growth and rebuild after swap removal', () => {
  const w = new World();
  const ids = [];
  const fill = n => {
    for (let i = ids.length; i < n; i++) {
      const id = w.create();
      ids.push(id);
      w.set(id, A, { value: i, name: 'name-' + i });
      if (i % 2 === 0) w.set(id, B);
    }
  };
  const query = () => [...w.query(A, B)];
  assert.deepEqual(query(), []);
  fill(12);
  assert.deepEqual(query(), ids.filter((_, i) => i % 2 === 0));
  const cache = () => w.storageStats().cache;
  const before = cache();
  w.set(ids[2], B, { value: 10 });
  w.set(ids[4], C);
  assert.deepEqual([...w.query(B, A)], query());
  assert.equal(cache().hits, before.hits + 2);
  assert.equal(cache().builds, before.builds);
  const old = w.pool(A).data.value;
  fill(513);
  assert.notEqual(w.pool(A).data.value, old);
  assert.equal(w.get(ids[512], A).name, 'name-512');
  assert.equal(query().length, 257);
  assert.equal(cache().builds, before.builds + 1);
  const stamped = w.pool(A).changed[512];
  w.remove(ids[0], A);
  assert.equal(w.pool(A).row(ids[512]), 0);
  assert.equal(w.pool(A).changed[0], stamped);
  assert.equal(w.get(ids[512], A).name, 'name-512');
  assert.equal(query().length, 256);
  w.destroy(ids[2]);
  const replacement = w.create();
  w.set(replacement, A);
  w.set(replacement, B);
  assert.ok(!query().includes(ids[2]) && query().includes(replacement));
  assert.throws(() => w.set(ids[2], A, { value: 999 }), /Stale/);
  assert.equal(w.get(replacement, A).value, 0);
  assert.equal(cache().entries, 1);
  assert.ok(cache().bytes >= 257 * Float64Array.BYTES_PER_ELEMENT);
  assert.ok(cache().allocatedBytes > cache().bytes);
  assert.ok(w.storageStats().poolBytes > cache().bytes);
});

test('nested and interrupted queries release locks on break, explicit return and exceptions', () => {
  for (const cacheQueries of [true, false]) {
    const w = new World({ cacheQueries }), id = w.create();
    w.set(id, A); w.set(id, B);
    const delayed = w.query(A, B);
    const extra = w.create();
    w.set(extra, A); w.set(extra, B);
    assert.deepEqual([...delayed], [id, extra]);
    for (const first of w.query(A, B)) {
      w.set(first, A, { value: 5 });
      for (const inner of w.query(B, A)) {
        assert.throws(() => w.set(inner, C), /Structural/);
        break;
      }
      assert.throws(() => w.remove(first, B), /Structural/);
      w.defer(world => world.remove(first, B));
      assert.throws(() => w.flush(), /Structural/);
      break;
    }
    w.flush();
    assert.deepEqual([...w.query(B, A)], [extra]);
    const it = w.query(A, B);
    assert.equal(it.next().value, extra);
    assert.throws(() => w.create(), /Structural/);
    it.return();
    assert.throws(() => { for (const x of w.query(A, B)) w.destroy(x); }, /Structural/);
    assert.throws(() => { for (const x of w.query(A)) throw new Error('stop at ' + x); }, /stop at/);
    w.destroy(extra);
    assert.deepEqual([...w.query(B, A)], []);
    assert.throws(() => [...w.query()], /requires/);
    assert.throws(() => [...w.query(A, component('A'))], /Duplicate/);
    w.set(id, C);
  }
});

test('a failed system releases the engine step guard and the world query lock', () => {
  const engine = new Engine(), n = engine.node('test');
  engine.onUpdate = ({ world }) => {
    for (const id of world.query(Hierarchy, Local)) world.remove(id, Local);
  };
  assert.throws(() => engine.step(), e => e.system === 'Update' && e.entity === n.id && e.component === Local.id);
  engine.onUpdate = null;
  engine.node('next');
  assert.equal(engine.step().transforms, 2);
  engine.dispose();
});

test('bulk traversal shares the ordered result and protects it even when a visitor fails', () => {
  for (const cacheQueries of [true, false]) {
    const engine = new Engine({ cacheQueries }), w = engine.world;
    engine.node('moving').motion({ dy: 10 });
    engine.step(0.25);
    assert.equal(w.storageStats().cache !== null, cacheQueries);
    assert.equal(w.get(engine.tree.draw[0], Local).y, 10);
    for (let i = 0; i < 64; ++i) {
      const id = w.create();
      w.set(id, A);
      if (i % 3) w.set(id, B);
    }
    const expected = [...w.query(A, B)], visited = [];
    w.forEach([B, A], id => {
      visited.push(id);
      w.set(id, A, { value: 1 });
    });
    assert.deepEqual(visited, expected);
    assert.throws(() => w.forEach([A], id => w.destroy(id)), /Structural/);
    assert.throws(() => w.forEach([A, B], () => { throw new Error('stop'); }), /stop/);
    w.remove(visited[0], B);
    const after = [];
    w.forEach([A, B], id => after.push(id));
    assert.deepEqual(after, [...w.query(B, A)]);
    assert.equal(after.length, expected.length - 1);
    assert.throws(() => w.forEach([], () => {}), /requires/);
    engine.dispose();
  }
});

// Deterministic, bounded, and compared after EVERY operation. The oracle
// knows only maps of component data and active handles, never pool rows.
test('fixed-seed CRUD and joins agree step by step with a Map oracle', () => {
  const seed = 0x2415ec5;
  let state = seed;
  const random = n => {
    state ^= state << 13; state ^= state >>> 17; state ^= state << 5;
    return (state >>> 0) % n;
  };
  const w = new World(), model = new Map(), stale = [];
  const combinations = [[A], [B], [C], [A, B], [B, C], [C, A], [A, B, C]];
  for (let i = 0; i < 5000; i++) {
    const where = 'seed=' + seed + ' step=' + i;
    const op = random(12), type = types[random(types.length)];
    if (!model.size || (op < 2 && model.size < 80)) {
      model.set(w.create(), new Map());
    } else {
      const id = [...model.keys()][random(model.size)], components = model.get(id);
      if (op === 2 || (op === 1 && model.size >= 80)) {
        w.destroy(id);
        stale.push(id);
        model.delete(id);
      } else if (op < 6) {
        w.remove(id, type);
        components.delete(type);
      } else if (op < 11) {
        const patch = { value: random(37) };
        if (type === A) patch.name = 'v' + i;
        w.set(id, type, patch);
        components.set(type, { ...type.defaults, ...patch });
      } else {
        assert.deepEqual(w.get(id, type), components.get(type), where);
      }
    }
    if (stale.length) {
      const dead = stale[random(stale.length)];
      assert.equal(w.alive(dead), false, where);
      assert.equal(w.get(dead, type), undefined, where);
    }
    for (const query of combinations) {
      const expected = [];
      for (const [id, components] of model) {
        if (query.every(t => components.has(t))) expected.push(id);
      }
      assert.deepEqual(sorted(w.query(...query)), sorted(expected), where);
      const visited = [];
      w.forEach(query, id => visited.push(id));
      assert.deepEqual(sorted(visited), sorted(expected), where);
    }
    for (const [id, components] of model) {
      assert.ok(w.alive(id), where);
      for (const t of types) assert.deepEqual(w.get(id, t), components.get(t), where);
    }
  }
  assert.ok(stale.length > 100 && w.storageStats().cache.hits > 1000);
});
