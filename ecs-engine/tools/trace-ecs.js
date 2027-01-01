import { collect } from './trace-runner.js';

await collect('ecs', async () => {
  const { manifest: m, fixture: f, sources, frame, frames, canvas, next, input, finish, split, pixelData } = window.m0;
  const { Engine, Hierarchy, Sprite, Label, Transform, Texture } = await import('/src/index.js');
  const { importCreator, spriteFrames } = await import('/src/creator.js');
  // Preserve M0's full vertex uploads and simple Sprite importer for exact
  // historical replay. The default renderer has a separate GL probe.
  const engine = new Engine({ canvas, width: m.canvas.width, height: m.canvas.height,
    rendering: { incremental: false } });
  const { world } = engine, warnings = [];
  const byPath = new Map();
  let scene;

  function paths() {
    const names = new Map([[scene.id, '']]);
    // Reconstruct stable identities from actual relationships after commit.
    const named = id => {
      if (!names.has(id)) {
        const node = world.get(id, Hierarchy);
        names.set(id, named(node.parent) + '/' + node.name);
      }
      return names.get(id);
    };
    for (const id of world.query(Hierarchy)) {
      if (id !== scene.id) byPath.set(named(id), engine.ref(id));
    }
    return names;
  }

  if (f.scene) {
    const entries = f.textures.map(path => ({ meta: sources[path + '.meta'], url: '/' + path }));
    const loaded = importCreator(engine, sources[f.scene], { frames: spriteFrames(entries, { legacy: true }) });
    scene = loaded.root;
    warnings.push(...loaded.warnings);
    paths();
    await engine.textures.ready();
  } else {
    scene = engine.node('Scene');
    const root = engine.node('Canvas', scene).setPosition(...m.camera.center);
    byPath.set('/Canvas', root);
    engine.node(split(m.camera.path)[1], root).camera({
      clear: m.camera.clearFlags & 1,
      zoom: m.camera.zoom, background: m.camera.backgroundRGB.reduce((n, byte) => n * 256 + byte, 0)
    });
    for (const def of f.nodes) {
      const [parent, name] = split(def.path);
      const node = engine.node(name, byPath.get(parent)).setPosition(...def.xy).setZ(def.z ?? 0);
      if (def.texture) {
        const texture = engine.texture(def.texture, { width: 2, height: 2, data: pixelData(def.texture) });
        node.setSize(...f.size).sprite(texture);
      }
      byPath.set(def.path, node);
    }
  }
  const ops = {
    instantiate({ path, xy }) {
      const [parent, name] = split(path);
      const instance = importCreator(engine, sources[f.prefab], { parent: byPath.get(parent) });
      warnings.push(...instance.warnings);
      instance.root.set(Hierarchy, { name }).setPosition(...xy);
      byPath.set(path, instance.root);
    },
    pose({ path, xy, angle, scale }) { byPath.get(path).setPosition(...xy).setAngle(angle).setScale(...scale); },
    opacity({ path, value }) { byPath.get(path).setOpacity(value); },
    z({ path, value }) { byPath.get(path).setZ(value); },
    destroy(path) { byPath.get(path).destroy(); },
    alive(path) { return byPath.get(path).alive; }
  };
  engine.onUpdate = (_, dt) => { frame().dt = dt; input(ops); };
  const submit = engine.device.submit.bind(engine.device);
  engine.device.submit = packet => {
    frame().events.push('beforeSubmit');
    const count = submit(packet);
    frame().events.push('afterSubmit');
    return count;
  };
  for (let index = 0; index < f.frames.length; ++index) {
    if (index) next(index);
    const stats = engine.step(1 / m.clock.fps);
    const row = frame(), names = paths();
    const [view] = engine.frame.views;
    if (engine.frame.views.length !== 1 || view.zoom !== m.camera.zoom ||
        view.clear !== (m.camera.clearFlags & 1)) throw new Error('Wrong camera settings');
    row.visible = view.visible.map(id => names.get(id));
    row.batches = view.batches.map(batch => batch.count);
    row.native.phases = [...engine.schedule.timings.keys()];
    row.native.textureEntities = world.pool(Texture).size;
    row.native.stats = stats;
    const records = [];
    for (const [id, path] of names) {
      if (!path) continue;
      const t = world.get(id, Transform), label = world.get(id, Label);
      records.push({ path, matrix: [t.a, t.b, t.c, t.d, t.tx, t.ty], text: label?.text,
        texture: label ? null : world.get(id, Sprite)?.texture });
    }
    finish(engine.device.gl, records);
  }
  engine.dispose();
  return { warnings, frames };
});
