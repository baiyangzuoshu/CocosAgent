import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Engine, Schedule, World, Local, Transform, Hierarchy, Sprite, Style, Texture,
  Quad, component, Events } from '../src/index.js';
import { slot } from '../src/storage.js';

const write = (...fields) => ({ access: { write: fields } });
const read = (...fields) => ({ access: { read: fields } });
const turn = () => new Promise(resolve => setImmediate(resolve));

test('all systems publish immutable access declarations and run in the compiled order', () => {
  const e = new Engine();
  const plan = e.schedule.describe();
  assert.equal(plan.length, 17);
  for (const s of plan) {
    assert.ok(s.access.read.length && s.access.write.length, s.name);
    assert.throws(() => s.access.write.push('external.test'), TypeError);
  }
  assert.ok(plan.find(s => s.name === 'Animation').access.write.includes('component.Local.x'));
  assert.ok(plan.find(s => s.name === 'Submit').access.write.includes('external.device.draw'));
  e.stepOnce();
  assert.deepEqual(e.schedule.order, plan.map(s => s.name));
  assert.deepEqual([...e.schedule.timings.keys()], e.schedule.order);
  e.dispose();
});

test('diagnostics name missing producers, invalid edges, ambiguous writers and cycles', () => {
  assert.throws(() => new Schedule().add('Reader', { reads: ['clock'] }).compile(),
    { systems: ['Reader'], fields: ['clock'] });
  assert.deepEqual(new Schedule({ external: ['clock'] }).add('Reader', { reads: ['clock'] }).compile(), ['Reader']);
  for (const how of ['before', 'after']) {
    assert.throws(() => new Schedule().add('X', { [how]: ['missing'] }).compile(),
      err => err.systems.includes('missing') && err.fields[0] === how);
  }
  assert.throws(() => new Schedule().add('A', { writes: ['p'] }).add('B', { writes: ['p'] }).compile(),
    { systems: ['A', 'B'], fields: ['p'] });
  assert.throws(() => new Schedule().add('A', { after: ['B'], ...write('component.Local') })
    .add('B', { after: ['A'], ...read('component.Local.x') }).compile(),
    err => /cycle/.test(err.message) && err.fields.includes('component.Local.x') && err.systems.join() === 'A,B,A');
  assert.throws(() => new Schedule().add('A', write('Local.x')), /Invalid access/);
  assert.throws(() => new Schedule().add('S', { after: ['R'] }).add('R', { phase: 'render' }).compile(), /cycle/);
});

test('read/write and write/write conflicts use field boundaries and transitive ordering', () => {
  for (const [a, b] of [['component.Local', 'component.Local.x'], ['resource.frame', 'resource.frame.vertices'],
    ['external.device.draw', 'external.device.draw']]) {
    for (const use of [read, write]) {
      assert.throws(() => new Schedule().add('A', write(a)).add('B', use(b)).compile(),
        { systems: ['A', 'B'], fields: [b] });
      assert.deepEqual(new Schedule().add('B', { after: ['X'], ...use(b) })
        .add('A', { before: ['X'], ...write(a) }).add('X', {}).compile(), ['A', 'X', 'B']);
    }
  }
  assert.deepEqual(new Schedule().add('A', write('component.Local.x'))
    .add('B', write('component.Local.y', 'component.Local.xx')).compile(), ['A', 'B']);
});

test('tickets refer to new entities without mutating a locked query, foreign tickets are rejected', () => {
  const w = new World(), c = w.commands, linker = component('Link', { peer: 0 }, { entities: ['peer'] });
  const parent = w.create('parent');
  w.set(parent, linker);
  let ticket;
  for (const id of w.query(linker)) {
    ticket = c.create('child');
    const patch = { peer: ticket };
    c.set(id, linker, patch);
    patch.peer = 0;
    c.set(ticket, linker, { peer: id });
    assert.equal(ticket.id, 0);
    assert.ok(Object.isFrozen(ticket));
    assert.deepEqual(c.pending.map(item => item.op), ['create', 'set', 'set']);
    assert.throws(() => c.flush(), /Structural/);
    assert.equal(w.resolve('child'), undefined);
  }
  assert.deepEqual(w.flush().map(row => row.status), ['executed', 'executed', 'executed']);
  assert.equal(w.resolve('child'), ticket.id);
  assert.equal(w.get(parent, linker).peer, ticket.id);
  assert.equal(w.get(ticket.id, linker).peer, parent);
  const foreign = new World().commands.create();
  assert.throws(() => c.destroy(foreign), /this World/);
  c.set(parent, linker, { peer: foreign });
  c.set(parent, linker, { peer: ticket });
  c.remove(ticket, linker);
  c.remove(ticket, linker);
  assert.deepEqual(w.flush().map(r => r.status), ['dropped', 'merged', 'executed', 'dropped']);
  assert.equal(w.has(ticket.id, linker), false);
});

test('creation cancellation, destroy precedence, duplicate requests and generation checks are logged', () => {
  const e = new Engine(), c = e.commands;
  const t = c.node('canceled'), p = c.node('P', null, 'P');
  c.set(t, Local, { x: 2 });
  c.destroy(t);
  c.node('no parent', t);
  e.step();
  assert.deepEqual(c.last.map(r => r.reason), ['create-cancelled', 'applied', 'create-cancelled',
    'create-cancelled', 'unavailable-parent']);
  assert.equal(t.id, 0);
  assert.equal(e.world.resolve('P'), p.id);
  assert.throws(() => c.reparent(p, new Engine().node()), /this World/);
  c.set(p, Local, { x: 3 });
  c.destroy(p);
  c.destroy(p.id);
  c.set(p.id, Style, { active: 1 });
  e.step();
  assert.deepEqual(c.last.map(r => r.reason), ['destroy-wins', 'destroyed', 'duplicate-destroy', 'destroy-wins']);
  const fresh = e.node();
  assert.equal(slot(fresh.id), slot(p.id));
  c.set(p, Local, { x: 22 });
  c.reparent(fresh, p);
  c.destroy(p);
  e.step();
  assert.deepEqual(c.last.map(r => r.status), ['dropped', 'dropped', 'dropped']);
  assert.equal(fresh.read(Local).x, 0);
  e.dispose();
});

test('last parent wins, cycles do not corrupt the graph and destruction uses the final subtree', () => {
  const e = new Engine(), c = e.commands;
  const p = e.node('P'), a = e.node('A', p), b = e.node('B', p), sub = e.node('Sub', a), rescue = e.node('C', p);
  const destroyed = [];
  for (const n of [p, a, b, sub, rescue]) {
    e.lifecycle.observe(n, { onDestroy(node) { destroyed.push(node.read(Hierarchy).name); } });
  }
  const t = c.node('safe');
  c.reparent(rescue, a);
  c.reparent(rescue, t);
  c.reparent(t, rescue);
  c.remove(b, Local);
  c.set(b, Hierarchy, { parent: t });
  p.destroy();
  a.destroy();
  e.step();
  assert.deepEqual(c.last.map(r => r.reason), ['applied', 'superseded-parent', 'applied',
    'Hierarchy cycle', 'required-component', 'managed-component', 'destroyed', 'destroyed-with-parent']);
  assert.deepEqual(destroyed, ['Sub', 'A', 'B', 'P']);
  assert.equal(rescue.read(Hierarchy).parent, t.id);
  assert.deepEqual(e.tree.draw, [t.id, rescue.id]);
  e.dispose();
});

test('Sprite attachment and removal own texture and geometry, direct texture deletion is refused', () => {
  const e = new Engine(), c = e.commands;
  const t = e.texture('white', {}), node = c.node('actor');
  c.set(node, Sprite, { texture: t });
  c.set(node, Sprite, { color: 1 });
  c.remove(node, Quad);
  c.destroy(t);
  e.step();
  assert.deepEqual(c.last.map(r => r.reason), ['applied', 'applied', 'applied', 'required-component', 'managed-texture']);
  assert.equal(e.world.get(t, Texture).refs, 1);
  assert.equal(e.world.get(node.id, Sprite).color, 1);
  c.remove(node, Sprite);
  e.step();
  assert.equal(e.world.has(node.id, Quad), false);
  assert.equal(e.world.alive(t), false);
  e.dispose();
});

test('legacy deferred writes become commands and nested deferred work waits for the next commit', () => {
  const e = new Engine(), n = e.node();
  e.world.defer(w => {
    const entity = w.create('data');
    w.set(entity, Local, { x: 4 });
    w.destroy(n.id);
    w.defer(next => next.remove(entity, Local));
    assert.throws(() => w.commands.flush(), /Recursive/);
  });
  e.step();
  assert.deepEqual(e.commands.last.map(r => r.op), ['create', 'set', 'destroy']);
  assert.equal(n.alive, false);
  assert.equal(e.world.get(e.world.resolve('data'), Local).x, 4);
  e.step();
  assert.equal(e.world.has(e.world.resolve('data'), Local), false);
  e.dispose();
});

test('a reparent and a child deletion precede late decode on a recycled texture slot', async () => {
  let complete;
  const e = new Engine({ decode: () => new Promise(resolve => { complete = resolve; }) });
  const target = e.node().setPosition(100, 0), p = e.node().setPosition(4, 0);
  const survivor = e.node('', p).setPosition(3, 0);
  const old = e.texture('delayed'), child = e.node('', p).sprite(old);
  e.step();
  await turn();
  e.commands.reparent(p, target);
  child.destroy();
  e.step();
  assert.deepEqual(e.syncPoints[0].commands.map(r => r.op), ['reparent', 'destroy']);
  assert.equal(survivor.read(Transform).tx, 107);
  assert.ok(!child.alive && !e.world.alive(old));
  const fresh = e.texture('delayed', { id: 'fresh' });
  assert.equal(slot(fresh), slot(old));
  assert.notEqual(fresh, old);
  survivor.sprite(fresh);
  complete({ id: 'old' });
  await turn();
  const r = e.events.watch('texture');
  e.pause();
  e.advance(2);
  assert.deepEqual(e.syncPoints.map(s => s.deliveries), [[]]);
  e.resume();
  e.advance(0);
  assert.deepEqual(r.read().events, []);
  e.stepOnce();
  const delivery = { id: old, status: 'dropped', reason: 'stale-request' };
  assert.deepEqual(e.syncPoints[1].deliveries, [delivery]);
  assert.deepEqual(r.read().events[0].value, delivery);
  assert.equal(e.world.get(fresh, Texture).gpu.pixels.id, 'fresh');
  assert.equal(survivor.read(Transform).tx, 107);
  e.dispose();
});

test('completed jobs wait for a simulation boundary, same-step deliveries have stable ordering', async () => {
  const pending = new Map(), e = new Engine({ decode: url => new Promise((ok, fail) => pending.set(url, { ok, fail })) });
  const a = e.texture('first'), b = e.texture('second');
  e.step();
  await turn();
  pending.get('second').fail(new Error('missing'));
  pending.get('first').ok({});
  await turn();
  e.advance(0);
  assert.equal(e.world.get(a, Texture).state, 'loading');
  e.step();
  assert.deepEqual(e.syncPoints[1].deliveries.map(d => [d.id, d.reason]), [[a, 'decoded'], [b, 'failed']]);
  assert.equal(e.world.get(a, Texture).state, 'ready');
  assert.equal(e.world.get(b, Texture).error.message, 'missing');
  e.dispose();
});

test('fixed clock consumes cloned inputs once, limits catch-up and keeps the fraction across pause', () => {
  const e = new Engine({ fixedDt: 0.1, maxSteps: 3 }), log = [];
  const first = { data: [1] };
  e.sendInput(first);
  first.data[0] = -1;
  e.onUpdate = ({ inputs, clock }) => {
    log.push(inputs.flatMap(x => x.data));
    if (clock.tick === 2) e.sendInput({ data: [3] });
  };
  for (const [dt, steps] of [[0.04, 0], [0.06, 1], [0.75, 3]]) {
    if (dt === 0.75) e.sendInput({ data: [2] });
    e.advance(dt);
    assert.equal(e.clock.steps, steps);
    assert.equal(e.schedule.order.filter(x => x === 'Submit').length, 1);
    assert.equal(e.schedule.order.filter(x => x === 'Update').length, steps);
    assert.equal(e.syncPoints.filter(x => x.system === 'Commit').length, steps);
  }
  assert.deepEqual(log, [[1], [2], [3], []]);
  assert.equal(e.clock.dropped, 4);
  e.pause();
  e.sendInput({ data: [4] });
  e.advance(100);
  assert.equal(e.time, 0.4);
  e.stepOnce();
  assert.equal(e.time, 0.5);
  assert.equal(e.clock.paused, true);
  e.resume();
  e.advance(0.05);
  assert.deepEqual(log.slice(4), [[4], []]);
  assert.deepEqual([e.clock.frame, e.clock.tick, e.clock.submissions], [6, 6, 6]);
  assert.equal(e.clock.dropped, 4);
  e.dispose();
});

test('independent readers retain complete ticks, report missed items and isolate consumer mutations', () => {
  const e = new Engine(), a = e.events.watch('input'), b = e.events.watch('input'), slow = e.events.watch('input');
  e.sendInput({ x: 1 });
  e.sendInput({ x: 2 });
  e.step();
  const first = a.read();
  first.events[0].value.x = 50;
  assert.equal(b.read().events[0].value.x, 1);
  assert.deepEqual(a.read(), { missed: 0, events: [] });
  e.sendInput({ x: 3 });
  e.step();
  e.pause();
  e.advance(7);
  assert.equal(e.events.watch('input').read().events.length, 3);
  e.stepOnce();
  assert.deepEqual(slow.read(), { missed: 2, events: [{ sequence: 3, tick: 2, value: { x: 3 } }] });
  assert.equal(a.read().missed, 0);
  e.stepOnce();
  assert.deepEqual(b.read(), { missed: 1, events: [] });
  assert.throws(() => new Events(0), RangeError);
  e.dispose();
});

test('replaying identical input reproduces system, command, event and durable state order across Worlds', () => {
  function replay() {
    const e = new Engine({ eventRetention: 8 });
    const a = e.node('a', null, 'a').collider({ tag: 2 }), b = e.node('b', null, 'b').collider({ tag: 5 });
    const contacts = e.events.watch('contact');
    e.onUpdate = () => {
      if (e.inputs.length) e.commands.set(a, Local, { x: e.inputs[0] });
      if (e.clock.tick === 3) e.commands.set(b, Local, { x: 9 });
    };
    e.sendInput(1);
    e.advance(3 / 60);
    const events = contacts.read().events.map(({ tick, value }) => [tick, value.type, value.tagA, value.tagB]);
    assert.deepEqual(events.map(x => x[1]), ['enter', 'stay', 'exit']);
    assert.equal(e.clock.submissions, 1);
    const result = { order: e.schedule.order, events,
      state: e.tree.draw.flatMap(id => [Hierarchy, Local].map(type => e.world.serialize(id, type))),
      commands: e.syncPoints.flatMap(s => (s.commands ?? []).map(c => [s.tick, c.op, c.status, c.reason])) };
    e.dispose();
    return result;
  }
  assert.deepEqual(replay(), replay());
});

test('headless frame boundaries reproduce the measured Creator Web 2.4.15 lifecycle probe', async () => {
  const trace = JSON.parse(await readFile(new URL('../docs/benchmarks/m2-lifecycle.json', import.meta.url)));
  assert.equal(trace.creatorVersion, '2.4.15');
  assert.deepEqual(trace.creator.map(r => r.events), trace.ecs.map(r => r.events));
  assert.ok([...trace.creator, ...trace.ecs].every(r => r.drawCalls > 0));
  const e = new Engine(), a = e.node().setActive(false), b = e.node(), log = [];
  e.lifecycle.observe(a, {
    onLoad() { log.push('onLoad'); },
    onEnable() { log.push('onEnable'); },
    onDisable() { log.push('onDisable active=' + !!a.read(Style).active); },
    start() { log.push('start'); },
    update() {
      log.push('update');
      if (e.clock.tick === 2) {
        a.destroy();
        log.push('afterRequest=' + a.alive);
      }
    },
    lateUpdate() { log.push('lateUpdate'); },
    onDestroy() {
      log.push('onDestroy valid=' + a.alive);
      b.destroy();
      log.push('peerRequested=' + b.alive);
    }
  });
  a.setActive(true);
  e.onBeforeUpdate = () => log.push('beforeUpdate');
  e.onAfterUpdate = () => log.push('afterUpdate');
  e.onBeforeDraw = () => log.push('beforeDraw A=' + a.alive + ' B=' + b.alive);
  e.onAfterDraw = () => log.push('afterDraw');
  for (const row of trace.creator) {
    e.stepOnce();
    assert.deepEqual(log.splice(0), row.events);
  }
  e.dispose();
});

test('new observers start at the update tail and hierarchy toggles do not restart them', () => {
  const e = new Engine(), p = e.node(), n = e.node('', p), log = [];
  e.onUpdate = () => {
    e.onUpdate = null;
    e.lifecycle.observe(n, Object.fromEntries(['onLoad', 'onEnable', 'start', 'update', 'lateUpdate', 'onDisable']
      .map(h => [h, () => log.push(h)])));
  };
  e.step();
  assert.deepEqual(log.splice(0), ['onLoad', 'onEnable', 'start']);
  p.setActive(false);
  e.step();
  n.setParent(null);
  e.step();
  assert.deepEqual(log, ['onDisable', 'onEnable', 'update', 'lateUpdate']);
  e.dispose();
});

test('invalid clocks, recursive stepping and failing destruction callbacks leave a usable engine', () => {
  assert.throws(() => new Engine({ maxSteps: 0 }), RangeError);
  assert.throws(() => new Engine({ fixedDt: NaN }), RangeError);
  const e = new Engine();
  for (const dt of [-1, NaN, Infinity, Number.MAX_VALUE]) assert.throws(() => e.advance(dt), RangeError);
  assert.equal(e.clock.frame, 0);
  e.onUpdate = () => e.step();
  assert.throws(() => e.step(), /system=Update.*Invalid engine/);
  e.onUpdate = null;
  const p = e.node(), t = e.texture('t', {}), c = e.node('C', p).sprite(t);
  e.lifecycle.observe(c, { onDestroy() {
    assert.throws(() => e.node('orphan', p), /Invalid parent/);
    throw new Error('bad callback');
  } });
  p.destroy();
  assert.throws(() => e.step(), /system=Commit.*bad callback/);
  assert.ok(!p.alive && !c.alive && !e.world.alive(t));
  assert.equal(e.syncPoints[0].commands[0].reason, 'destroyed');
  e.step();
  assert.deepEqual(e.tree.draw, []);
  e.dispose();
});
