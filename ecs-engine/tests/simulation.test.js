import test from 'node:test';
import assert from 'node:assert/strict';
import { Engine, Body, Local, Transform, Animation, AnimationClip, Tween, Voice, ImpulseBackend } from '../src/index.js';
import { simulate } from './fixtures/simulation.js';
import { importCreator } from '../src/creator.js';

const close = (x, y) => assert.ok(Math.abs(x - y) < 1e-5, x + ' != ' + y);
const linear = (field, value) => ({ field, keys: [{ time: 0, value: 0 }, { time: 1, value }] });

test('30, 60 and 120 Hz displays reproduce 120 steps, contact sequence, animation events and final pose', async () => {
  const result = await simulate(30);
  assert.deepEqual(result, await simulate(60));
  assert.deepEqual(result, await simulate(120));
  assert.equal(result.tick, 120);
  close(result.tx, 6);
  close(result.ty, -3);
  close(result.angle, 0);
  assert.deepEqual(result.events.map(x => x[0]), [15, 30, 45, 60, 75, 90, 105, 120]);
  assert.ok(result.pairs.some(([, type, sensor]) => sensor && type === 'exit'));
  assert.ok(result.pairs.some(([, type, sensor]) => !sensor && type === 'stay'));
});

test('script, clip, tween and dynamic body have explicit write order and no paused catch-up', () => {
  const e = new Engine({ fixedDt: 0.25 });
  e.physics.gravity.y = 0;
  const n = e.node().play(new AnimationClip({ duration: 1, tracks: [linear('x', 100), linear('y', 4)] }))
    .tween(Local, { x: 20 }, 1, 'inQuad');
  e.onUpdate = () => n.setPosition(-1, -1);
  e.advance(0.25);
  close(n.read(Local).x, 1.25);
  close(n.read(Local).y, 1);
  e.pause();
  e.advance(100);
  assert.equal(n.read(Tween).elapsed, 0.25);
  e.resume();
  n.body({ vx: 2 });
  e.advance(0.25);
  close(n.read(Local).x, 5.5);
  e.advance(0.5);
  close(n.read(Local).x, 6.5);
  close(n.read(Local).y, 2);
  assert.equal(n.read(Animation).playing, 0);
  assert.equal(n.read(Tween).playing, 0);
  assert.equal(e.clock.dropped, 0);
  assert.throws(() => new AnimationClip({ duration: 0 }), /duration/);
  assert.throws(() => new AnimationClip({ duration: 1, tracks: [linear('notAField', 2)] }), /track/);
  e.dispose();
});

test('dynamic pose is world-space under a rotated and scaled parent, kinematic targets follow the node', () => {
  const e = new Engine({ fixedDt: 0.5 });
  e.physics.gravity.y = 0;
  const parent = e.node().setPosition(10, 20).setAngle(90).setScale(2, 3);
  const dynamic = e.node('', parent).setPosition(1, 0).body({ vx: 6 });
  const kinematic = e.node('', parent).body({ type: 'kinematic' });
  e.stepOnce();
  close(dynamic.read(Transform).tx, 13);
  close(dynamic.read(Transform).ty, 22);
  close(dynamic.read(Local).y, -1);
  parent.setPosition(20, 20);
  kinematic.setPosition(0, 1);
  e.stepOnce();
  close(dynamic.read(Transform).tx, 16);
  close(dynamic.read(Transform).ty, 22);
  close(e.physics.get(kinematic.id).x, 17);
  close(e.physics.get(kinematic.id).vx, 14);
  parent.destroy();
  e.stepOnce();
  assert.equal(e.physics.size, 0);
  e.dispose();
});

test('extra shapes have independent identities, group matrix is symmetric and sensors do not resolve', () => {
  const e = new Engine();
  const actor = e.node().collider({ group: 2, sensor: 1, radius: 2, tag: 3 })
    .addCollider({ group: 2, sensor: 1, offsetX: 2, radius: 2, tag: 4 }).body({ gravityScale: 0 });
  e.node().setPosition(1, 0).collider({ group: 3 });
  e.step();
  assert.deepEqual(e.contacts.events.map(event => event.tagA), [3, 4]);
  assert.equal(actor.read(Local).x, 0);
  e.physics.setCollision(3, 2, false);
  e.step();
  assert.deepEqual(e.contacts.events.map(event => event.type), ['exit', 'exit']);
  e.physics.setCollision(2, 3, true);
  e.step();
  assert.deepEqual(e.contacts.events.map(event => event.type), ['enter', 'enter']);
  e.dispose();
});

test('a child keeps its world trajectory through moving, mirrored and skewed ancestors', () => {
  const e = new Engine({ fixedDt: 0.25 });
  e.physics.gravity.y = 0;
  const parent = e.node().setAngle(25).setScale(-2, 3).body({ vx: 2, angularVelocity: 90 });
  const pivot = e.node('', parent).setPosition(2, 4).setAngle(30);
  const child = e.node('', pivot).setPosition(1, 3).set(Local, { sx: -1, skewY: 12 })
    .body({ vy: 5, angularVelocity: -15 });
  e.step();
  const start = child.read(Transform);
  for (let i = 1; i <= 8; ++i) {
    e.stepOnce();
    const t = child.read(Transform);
    close(t.tx, start.tx);
    close(t.ty, start.ty + i * 1.25);
    const angle = Math.atan2(start.b, start.a) - 15 * i * Math.PI / 720;
    close(t.a / Math.hypot(t.a, t.b), Math.cos(angle));
    close(t.b / Math.hypot(t.a, t.b), Math.sin(angle));
  }
  pivot.setScale(0, 1);
  assert.throws(() => e.stepOnce(), /Singular physics parent/);
  e.dispose();
});

test('Creator sensors and rigid body shapes coexist on one node without duplicate self contacts', () => {
  const e = new Engine();
  const scene = importCreator(e, [
    { __type__: 'cc.Prefab', data: { __id__: 1 } },
    { __type__: 'cc.Node', groupIndex: 3, _components: [2, 3, 4].map(__id__ => ({ __id__ })) },
    { __type__: 'cc.RigidBody', _type: 2, _gravityScale: 0, _linearVelocity: { x: 1, y: 0 } },
    { __type__: 'cc.CircleCollider', _radius: 2, tag: 4 },
    { __type__: 'cc.PhysicsBoxCollider', _size: { width: 3, height: 4 }, tag: 5 }
  ]);
  assert.deepEqual(scene.warnings, []);
  e.node().setPosition(2, 0).collider();
  e.stepOnce();
  assert.deepEqual(e.contacts.events.map(x => [x.shapeA, x.tagA, x.sensor]), [[0, 4, true], [1, 5, false]]);
  close(scene.root.read(Body).vx, 0);
  close(scene.root.read(Local).x, -0.5);
  e.dispose();
});

test('a large step dispatches each boundary once, with the previous end before the next start', () => {
  const e = new Engine();
  const n = e.node().play(new AnimationClip({ duration: 0.5, loop: true,
    events: [{ name: 'end', time: 0.5 }, { name: 'start', time: 0 }] }));
  const reader = e.events.watch('animation');
  e.step(1);
  assert.deepEqual(reader.read().events.map(x => [x.value.cycle, x.value.name]),
    [[0, 'start'], [0, 'end'], [1, 'start'], [1, 'end'], [2, 'start']]);
  n.setActive(false);
  e.step(1);
  n.setActive(true);
  e.step(0);
  assert.equal(n.read(Animation).elapsed, 1);
  assert.equal(reader.read().events.length, 0);
  e.dispose();
});

test('replaceable integration backend and equal-mass circle impulses exchange velocities', () => {
  const e = new Engine();
  let steps = 0;
  e.physics.backend = new class extends ImpulseBackend {
    step(bodies, dt, gravity) { ++steps; super.step(bodies, dt, gravity); }
  }();
  const a = e.node().collider().body({ vx: 1, restitution: 1 });
  const b = e.node().setPosition(1.9, 0).collider().body({ vx: -1, restitution: 1 });
  e.stepOnce();
  assert.equal(steps, 1);
  close(a.read(Body).vx, -1);
  close(b.read(Body).vx, 1);
  close(b.read(Transform).tx - a.read(Transform).tx, 2);
  e.dispose();
});

test('audio waits for unlock, respects concurrency, individual pause, mute, resume and clip release', async () => {
  const e = new Engine({ fixedDt: 0.1 }), a = e.audio;
  a.register('fx', { duration: 0.25 });
  a.limit = 2;
  const one = a.play('fx'), two = a.play('fx', { loop: true });
  assert.equal(a.play('fx'), 0);
  e.advance(0.2);
  assert.equal(e.world.get(one, Voice).elapsed, 0);
  await a.unlock();
  a.pause(two);
  a.mix({ muted: true, volume: 0.75, buses: { effects: 0.5 } });
  e.advance(0.2);
  assert.equal(e.world.get(two, Voice).elapsed, 0);
  e.pause();
  e.advance(10);
  close(e.world.get(one, Voice).elapsed, 0.2);
  e.resume();
  a.pause(two, false);
  e.advance(0.1);
  assert.equal(a.count, 1);
  assert.equal(e.events.watch('audio').read().events[0].value.voice, one);
  close(e.world.get(two, Voice).elapsed, 0.1);
  a.release('fx');
  assert.equal(a.count, 0);
  assert.equal(a.clips, 0);
  e.dispose();
});

test('unloading scene drops old animation, audio and collision callbacks and frees associated handles', async () => {
  const e = new Engine({ fixedDt: 0.1 });
  e.assets.register({ uuid: 'A', kind: 'scene', value: [
    { __type__: 'cc.SceneAsset', scene: { __id__: 1 } }, { __type__: 'cc.Scene' }] });
  const scene = await e.scenes.load('A');
  const n = e.node('', scene.root).body().collider({ sensor: 1 }).play(new AnimationClip({
    duration: 0.1, loop: true, events: [{ time: 0.1, name: 'tick' }] }));
  e.node('', scene.root).collider({ radius: 50 });
  e.audio.register('fx', { duration: 10 });
  await e.audio.unlock();
  e.audio.play('fx', { node: n });
  const readers = ['animation', 'contact', 'audio'].map(name => e.events.watch(name));
  e.stepOnce();
  assert.equal(e.physics.size, 1);
  e.scenes.unload();
  e.stepOnce();
  for (const reader of readers) assert.deepEqual(reader.read().events, []);
  assert.equal(e.physics.size, 0);
  assert.equal(e.audio.count, 0);
  assert.equal(e.world.pool(Voice).size, 0);
  e.dispose();
});
