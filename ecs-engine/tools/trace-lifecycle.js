import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { checkSources, root, json, manifest } from './trace-input.js';
import { openBrowser, reference, runCase } from './trace-runner.js';

// The same three updates drive an actual cc.Component and an ECS lifecycle
// observer. Destroy A in update 2 and B from A's destruction callback.
async function measure() {
  const { frame, next, fixture, canvas } = window.m0;
  const frames = [{ events: [] }, { events: [] }, { events: [] }];
  let actor, peer, alive, run, engine, active, i = 0;
  const emit = s => frames[i].events.push(s);
  const hooks = {
    onLoad() { emit('onLoad'); },
    onEnable() { emit('onEnable'); },
    start() { emit('start'); },
    update() {
      emit('update');
      if (i === 1) {
        actor.destroy();
        emit('afterRequest=' + alive(actor));
      }
    },
    lateUpdate() { emit('lateUpdate'); },
    onDisable() { emit('onDisable active=' + active()); },
    onDestroy() {
      emit('onDestroy valid=' + alive(actor));
      peer.destroy();
      emit('peerRequested=' + alive(peer));
    }
  };
  const phases = {
    BEFORE_UPDATE: () => emit('beforeUpdate'),
    AFTER_UPDATE: () => emit('afterUpdate'),
    BEFORE_DRAW: () => emit('beforeDraw A=' + alive(actor) + ' B=' + alive(peer)),
    AFTER_DRAW: () => emit('afterDraw')
  };
  if (fixture.id === 'creator') {
    const cc = window.cc;
    if (cc.ENGINE_VERSION !== '2.4.15') throw new Error('Wrong Creator engine');
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Scene activation timeout')), 20000);
      cc.game.once(cc.game.EVENT_GAME_INITED, () => {
        cc.debug.setDisplayStats(false);
        cc.director.once(cc.Director.EVENT_AFTER_SCENE_LAUNCH, () => {
          cc.game.pause();
          clearTimeout(timer);
          resolve();
        });
      });
      window._CCSettings.debug = false;
      window.boot();
    });
    const parent = cc.director.getScene().getChildByName('Canvas');
    actor = new cc.Node('A');
    peer = new cc.Node('B');
    actor.active = false;
    actor.parent = peer.parent = parent;
    alive = n => cc.isValid(n);
    active = () => actor.active;
    actor.addComponent(cc.Class({ name: 'LifecycleProbe', extends: cc.Component, ...hooks }));
    actor.active = true;
    for (const [key, fn] of Object.entries(phases)) cc.director.on(cc.Director['EVENT_' + key], fn);
    cc.director._lastUpdate = 1000;
    run = () => cc.director.mainLoop(1000 + (i + 1) * 1000 / 60);
  } else {
    const { Engine, Style } = await import('/src/index.js');
    engine = new Engine({ canvas });
    engine.node('Camera').camera();
    engine.node('Witness').sprite(engine.texture('pixel', {
      width: 1, height: 1, data: new Uint8Array([255, 255, 255, 255])
    }));
    actor = engine.node('A').setActive(false);
    peer = engine.node('B');
    alive = n => n.alive;
    active = () => !!actor.read(Style).active;
    engine.lifecycle.observe(actor, hooks);
    actor.setActive(true);
    engine.onBeforeUpdate = phases.BEFORE_UPDATE;
    engine.onAfterUpdate = phases.AFTER_UPDATE;
    engine.onBeforeDraw = phases.BEFORE_DRAW;
    engine.onAfterDraw = phases.AFTER_DRAW;
    run = () => engine.advance(1 / 60);
  }
  for (; i < frames.length; ++i) {
    next(i);
    run();
    frames[i].drawCalls = frame().native.draws.length;
  }
  engine?.dispose();
  return { frames };
}

const build = await reference(await checkSources());
const browser = await openBrowser();
try {
  const result = { creatorVersion: manifest.reference, ecsVersion: (await json(join(root, 'package.json'))).version,
    chromium: browser.version(), backend: 'WebGL 1 / SwiftShader' };
  for (const id of ['creator', 'ecs']) {
    const fixture = { id, frames: [[], [], []] };
    const data = await runCase(browser, id === 'creator' ? build : null, fixture, measure);
    result[id] = data.frames;
    assert.ok(data.frames.every(row => row.drawCalls > 0));
  }
  const dir = join(root, '.m2');
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, 'lifecycle.json'), JSON.stringify(result, null, 2) + '\n');
  const timeline = frames => frames.map(row => row.events);
  assert.deepEqual(timeline(result.ecs), timeline(result.creator));
  assert.ok(result.creator[0].events.includes('lateUpdate'));
  assert.ok(result.creator[1].events.includes('beforeDraw A=false B=true'));
  assert.ok(result.creator[2].events.includes('beforeDraw A=false B=false'));
  console.log('Matched all lifecycle observations in .m2/lifecycle.json');
} finally {
  await browser.close();
}
