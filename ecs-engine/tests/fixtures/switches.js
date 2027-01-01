// One identical scenario runs on HeadlessDevice and an instrumented WebGL 1
// context. Keep this function self-contained for Playwright serialization.
export async function switches(rounds) {
  const web = typeof document !== 'undefined';
  const { Engine, Hierarchy, Texture, Sprite } = web ? await import('/src/index.js') : await import('../../src/index.js');
  const check = (ok, message) => { if (!ok) throw new Error(message); };
  const canvas = web ? document.querySelector('canvas') : undefined;
  const gl = canvas?.getContext('webgl', { alpha: false, depth: false, antialias: false, stencil: true });
  const live = {}, allocated = {};
  if (gl) for (const name of ['Texture', 'Program', 'Buffer', 'Framebuffer', 'Renderbuffer']) {
    const create = gl['create' + name], remove = gl['delete' + name];
    live[name] = new Set();
    allocated[name] = 0;
    gl['create' + name] = function (...args) {
      const handle = create.apply(gl, args);
      if (handle) { live[name].add(handle); ++allocated[name]; }
      return handle;
    };
    gl['delete' + name] = function (handle) { live[name].delete(handle); return remove.call(gl, handle); };
  }
  const handles = () => Object.fromEntries(Object.entries(live).map(([name, set]) => [name, set.size]));
  const pixels = color => ({ width: 2, height: 2, data: new Uint8Array(Array(4).fill(color).flat()) });
  let resolveLate, loading;
  const started = new Promise(resolve => { loading = resolve; });
  const e = new Engine({ canvas, width: 64, height: 64, decode: url => {
    if (url === 'delayed') return new Promise(resolve => { resolveLate = resolve; loading(); });
    throw new Error('Missing texture ' + url);
  } });
  const { assets, scenes, world } = e;
  const ref = __id__ => ({ __id__ });
  const scene = name => [
    { __type__: 'cc.SceneAsset', scene: ref(1) },
    { __type__: 'cc.Scene', _name: name, _children: [ref(2), ref(4)] },
    { __type__: 'cc.Node', _name: 'Camera', _components: [ref(3)] },
    { __type__: 'cc.Camera', node: ref(2) },
    { __type__: 'cc.Node', _name: 'background', _contentSize: { width: 64, height: 64 }, _components: [ref(5)] },
    { __type__: 'cc.Sprite', node: ref(4), _spriteFrame: { __uuid__: name + '.frame' } }
  ];
  const shared = [
    { __type__: 'cc.Prefab', data: ref(1) },
    { __type__: 'cc.Node', _name: 'shared', _contentSize: { width: 8, height: 8 }, _components: [ref(2)] },
    { __type__: 'cc.Sprite', node: ref(1), _spriteFrame: { __uuid__: 'shared.frame' } }
  ];
  const colors = { A: [255, 0, 0, 255], B: [0, 0, 255, 255], shared: [255, 255, 0, 255] };
  for (const name of ['A', 'B', 'shared', 'delayed', 'missing']) {
    assets.register({ kind: 'texture', uuid: name + '.png', source: colors[name] ? pixels(colors[name]) : name });
    assets.register({ kind: 'frame', uuid: name + '.frame', texture: name + '.png' });
    if (name !== 'shared') assets.register({ kind: 'scene', uuid: name, value: scene(name), depends: [name + '.frame'],
      instances: [{ parent: 1, prefab: 'badge', overrides: [{ index: 1, field: '_name', value: 'badge-' + name }] }] });
  }
  assets.register({ kind: 'prefab', uuid: 'badge', value: shared, depends: ['shared.frame'] });
  const target = new EventTarget();
  let hits = 0;
  const display = () => {
    scenes.listen(target, 'probe', () => ++hits);
    const before = hits;
    target.dispatchEvent(new Event('probe'));
    check(hits === before + 1, 'Leaked listener');
    e.stepOnce();
    const current = scenes.current;
    check(current.prefabs[0].root.read(Hierarchy).name === 'badge-' + current.uuid, 'Wrong Prefab override');
    check(e.stats.visible === 2 && e.stats.drawCalls === 2, 'Wrong visible order');
    if (!gl) return;
    const read = new Uint8Array(4);
    for (const [x, name] of [[1, current.uuid], [32, 'shared']]) {
      gl.readPixels(x, x, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, read);
      check(read.every((c, i) => c === colors[name][i]), 'Wrong pixel ' + name);
    }
    check(gl.getError() === gl.NO_ERROR, 'WebGL error');
  };
  const capture = () => {
    const textures = [...world.query(Texture)].map(id => e.textures.describe(id));
    const nodes = world.pool(Hierarchy).size;
    return { nodes, entities: nodes + textures.length, sprites: world.pool(Sprite).size, textures: textures.length,
      refs: textures.reduce((n, t) => n + t.refs, 0), rgbaBytes: textures.reduce((n, t) => n + t.rgbaBytes, 0),
      lifecycle: e.lifecycle.size, assets: assets.stats(), scenes: scenes.stats(), handles: handles() };
  };

  await scenes.load('A');
  const resident = e.node('persistent', scenes.current.root, 'persistent');
  const unpersist = scenes.persist(resident);
  display();
  const stable = scenes.current;
  await scenes.load('missing').then(() => check(false, 'Missing resource accepted'),
    error => check(/Missing texture/.test(error.message), error.message));
  check(scenes.current === stable && stable.root.alive, 'Lost current scene');
  const stale = scenes.deliver(stable.root, Promise.resolve('old data'), () => check(false, 'Stale write'));
  await stale;
  const late = scenes.load('delayed').then(() => 'unexpected', error => error.name);
  await started;
  await scenes.load('B');
  check((await late) === 'AbortError', 'Superseded request ran');
  display();
  const dropped = e.syncPoints.flatMap(step => step.deliveries ?? []).map(d => d.reason);
  resolveLate(pixels([1, 2, 3, 255]));
  await assets.drain();
  await scenes.load('A');
  display();
  dropped.push(...e.syncPoints.flatMap(step => step.deliveries ?? []).map(d => d.reason));
  check(dropped.includes('stale-request') && dropped.includes('stale-scene'), 'Missing stale diagnostics ' + dropped);
  const warm = capture(), samples = [];
  const sharedId = assets.describe('shared.png').texture;
  for (let i = 1; i <= rounds; ++i) {
    for (const name of ['B', 'A']) {
      await scenes.load(name);
      display();
      check(resident.read(Hierarchy).parent === scenes.current.root.id, 'Persistent node not transferred');
      check(assets.describe('shared.png').texture === sharedId, 'Shared texture churn');
      const counts = capture();
      check(JSON.stringify(counts) === JSON.stringify(warm), 'Growth ' + i + ' ' + name + ' ' + JSON.stringify(counts));
    }
    if (i === 1 || !(i % 25)) samples.push({ round: i, ...capture() });
  }
  await assets.drain();
  e.stepOnce();
  const final = capture(), explanation = assets.explainTexture(sharedId);
  check(JSON.stringify(warm) === JSON.stringify(final), 'Unexpected final counts');
  check(explanation.instances.length === 1 && explanation.requests.length === 1 && explanation.batches.length === 1,
    'Incomplete texture ownership');
  check(shared[1]._name === 'shared', 'Source prefab modified');
  unpersist();
  scenes.unload();
  e.stepOnce();
  const unloaded = capture();
  check(!unloaded.entities && !unloaded.assets.owners && !unloaded.lifecycle && !unloaded.scenes.listeners, 'Unload leak');
  e.dispose();
  const disposed = handles();
  check(!Object.values(disposed).some(Boolean), 'GPU leak');
  return { rounds, switches: rounds * 2, whitelist: ['persistent'], warm, samples, final, explanation,
    dropped, allocated, unloaded, disposed };
}
