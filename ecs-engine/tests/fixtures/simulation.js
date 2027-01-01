export async function simulate(fps) {
  const { Engine, Local, Transform, AnimationClip } = typeof document === 'undefined'
    ? await import('../../src/index.js') : await import('/src/index.js');
  const e = new Engine({ eventRetention: 180 });
  e.physics.gravity.y = -20;
  const actor = e.node('actor').collider({ radius: 1 }).body({ vx: 3 });
  e.node('floor').setPosition(0, -5).collider({ shape: 'box', width: 100, height: 2 }).body({ type: 'static' });
  e.node('sensor').setPosition(3, -3).collider({ sensor: 1, radius: 0.5, tag: 1 });
  const clip = new AnimationClip({ duration: 0.5, loop: true,
    tracks: [{ type: Local, field: 'angle', keys: [{ time: 0, value: 0 }, { time: 0.5, value: 90 }] }],
    events: [{ time: 0.25, name: 'half' }, { time: 0.5, name: 'end' }] });
  const visual = e.node('visual', actor).play(clip);
  const events = e.events.watch('animation'), contacts = e.events.watch('contact');
  for (let i = 0; i < fps * 2; ++i) e.advance(1 / fps);
  const { tx, ty } = actor.read(Transform);
  const pairs = contacts.read().events.map(item => [item.tick, item.value.type, item.value.sensor]);
  const report = { tick: e.clock.tick, tx, ty, angle: visual.read(Local).angle,
    events: events.read().events.map(item => [item.tick, item.value.name]), pairs };
  e.dispose();
  return report;
}
