import assert from 'node:assert/strict';
import { simulate } from '../tests/fixtures/simulation.js';
import { probeWeb } from './probe-web.js';

async function setup() {
  const { Engine, Voice, AnimationClip, Transform } = await import('/src/index.js');
  const e = new Engine({ canvas: document.querySelector('canvas'), width: 320, height: 200, fixedDt: 0.1 });
  e.input.bind();
  e.assets.register({ uuid: 'A', kind: 'scene', value: [
    { __type__: 'cc.SceneAsset', scene: { __id__: 1 } }, { __type__: 'cc.Scene' }] });
  const { root } = await e.scenes.load('A');
  e.node('camera', root).setPosition(160, 100).camera();
  const parent = e.node('parent', root).setPosition(100, 100).setAngle(90).setScale(2, 3);
  const actor = e.node('body', parent).setPosition(1, 0).body({ vx: 10, gravityScale: 0 })
    .play(new AnimationClip({ duration: 0.1, loop: true, events: [{ name: 'beat', time: 0.1 }] }));
  const audio = e.audio;
  // A silent buffer exercises Web Audio without any network or output dependency.
  audio.register('silent', new AudioBuffer({ length: 44100, sampleRate: 44100 }));
  audio.limit = 1;
  const voice = audio.play('silent', { node: actor, loop: true });
  const blocked = audio.play('silent') === 0;
  const events = e.events.watch('animation');
  const state = () => ({
    unlocked: audio.unlocked, context: audio.context?.state ?? null, muted: audio.muted,
    voices: audio.count, sources: audio.sources, bodies: e.physics.size,
    elapsed: e.world.get(voice, Voice)?.elapsed ?? null, tick: e.clock.tick,
    actorX: actor.alive ? actor.read(Transform).tx : null, animation: events.read().events.length
  });
  e.stepOnce();
  window.testEngine = e;
  window.checkPlayback = () => {
    e.stepOnce();
    const running = state();
    audio.mix({ muted: true, volume: 0.5, buses: { effects: 0.25 } });
    e.pause();
    e.advance(10);
    const paused = state();
    e.resume();
    e.advance(0.1);
    const resumed = state();
    e.scenes.unload();
    e.stepOnce();
    const unloaded = state();
    audio.release('silent');
    const clips = audio.clips;
    e.dispose();
    return { running, paused, resumed, unloaded, clips };
  };
  return { locked: state(), blocked };
}

async function exercise(page) {
  await page.mouse.click(10, 10);
  await page.waitForFunction(() => window.testEngine.audio.unlocked);
  const playback = await page.evaluate(() => window.checkPlayback());
  const runs = [];
  let reference;
  for (const fps of [30, 60, 120]) {
    const result = await page.evaluate(simulate, fps);
    reference ??= result;
    assert.deepEqual(result, reference);
    const { tick, tx, ty, angle, events, pairs } = result;
    const counts = {};
    for (const [, type, sensor] of pairs) {
      const key = (sensor ? 'sensor.' : 'body.') + type;
      counts[key] = (counts[key] ?? 0) + 1;
    }
    runs.push({ fps, tick, tx, ty, angle, events, counts });
  }
  return { ...playback, runs };
}

const r = await probeWeb('.m7', 'simulation', setup, undefined, exercise);
const { locked, blocked, running, paused, resumed, unloaded, clips } = r;
assert.deepEqual([locked.unlocked, locked.sources, locked.elapsed, blocked], [false, 0, 0, true]);
assert.deepEqual([running.context, running.sources, running.elapsed, running.actorX], ['running', 1, 0.1, 102]);
assert.deepEqual([paused.tick, paused.sources, paused.elapsed, paused.muted, paused.animation], [2, 0, 0.1, true, 0]);
assert.deepEqual([resumed.tick, resumed.sources, resumed.elapsed, resumed.actorX, resumed.animation], [3, 1, 0.2, 103, 1]);
assert.deepEqual([unloaded.voices, unloaded.sources, unloaded.bodies, unloaded.animation, clips], [0, 0, 0, 0, 0]);
assert.equal(r.runs[0].tick, 120);
assert.equal(r.runs[0].events.length, 8);
console.log('Matched all fixed-step sequences and Web Audio lifecycle checks.', r.runs[0]);
