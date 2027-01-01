// Keep this function self-contained. Playwright serializes the same function
// that Node calls, and only the graphics device changes between runs.
export async function frameLoads({ count, seed, warmup, rounds, frames }) {
  const web = typeof document !== 'undefined';
  const { Engine, Hierarchy, Sprite, Texture, Motion, Local, Rect, Transform } = web
    ? await import('/src/index.js') : await import('../../src/index.js');
  const check = (ok, message) => { if (!ok) throw new Error(message); };
  check([count, seed, warmup, rounds, frames].every(Number.isSafeInteger) && count >= 100 &&
    count % 100 === 0 && warmup > 0 && frames > 0 && rounds > 0, 'Invalid frame workload');
  const side = Math.ceil(Math.sqrt(count)), width = side * 8;
  const canvas = web ? document.querySelector('canvas') : undefined;
  const gl = canvas?.getContext('webgl', { alpha: false, depth: false, stencil: true, antialias: false });
  const handles = new Set();
  let bytes, calls, indices;
  if (gl) {
    for (const type of ['Texture', 'Program', 'Buffer', 'Framebuffer', 'Renderbuffer']) {
      const create = gl['create' + type], remove = gl['delete' + type];
      gl['create' + type] = function (...args) {
        const handle = create.apply(gl, args);
        if (handle) handles.add(handle);
        return handle;
      };
      gl['delete' + type] = function (handle) { handles.delete(handle); return remove.call(gl, handle); };
    }
    const upload = gl.bufferSubData, draw = gl.drawElements;
    gl.bufferSubData = function (type, offset, data) {
      if (type === gl.ARRAY_BUFFER) bytes += data.byteLength;
      return upload.apply(gl, arguments);
    };
    gl.drawElements = function (mode, n) {
      ++calls;
      indices += n;
      return draw.apply(gl, arguments);
    };
  }

  const slots = Array.from({ length: count }, (_, i) => i);
  let state = seed;
  for (let i = count - 1; i > 0; --i) {
    state ^= state << 13; state ^= state >>> 17; state ^= state << 5;
    const j = (state >>> 0) % (i + 1);
    [slots[i], slots[j]] = [slots[j], slots[i]];
  }
  const xy = i => ({ x: i % side * 8 + 4 - width / 2, y: Math.floor(i / side) * 8 + 4 - width / 2 });
  const ms = values => {
    const sorted = [...values].sort((a, b) => a - b);
    const p = f => Math.round(sorted[Math.ceil(sorted.length * f) - 1] * 10000) / 10000;
    return { p50: p(0.5), p95: p(0.95) };
  };

  function run(kind, timings) {
    const e = new Engine({ canvas, width, height: width });
    const { world, commands } = e;
    const tree = kind === 'deep' || kind === 'wide';
    const moving = kind === 'dense' ? count : kind === 'sparse' ? count / 100 : 0;
    const churn = kind === 'churn' ? count / 20 : 0;
    const root = e.node('root');
    e.node('camera').camera({ background: 0 });
    const groups = tree ? [root] : Array.from({ length: 10 }, () => e.node('group', root));
    const group = i => groups[i % groups.length];
    const tex = e.texture('grid', { width: 1, height: 1, data: new Uint8Array([255, 255, 255, 255]) });
    const items = [];
    const size = { width: 5, height: 5 };
    for (let i = 0; i < count; ++i) {
      const nested = kind === 'deep' && i > 0;
      const { x, y } = xy(i), p = nested ? xy(i - 1) : { x: 0, y: 0 };
      const item = e.node('tile', nested ? items[i - 1] : group(i));
      items.push(item.setPosition(x - p.x, y - p.y).set(Rect, size).sprite(tex));
    }
    if (tree) root.motion({ dx: 1 });
    for (const slot of slots.slice(0, moving)) items[slot].motion({ dx: 1 });
    let cursor = 0;
    if (churn) e.onUpdate = () => {
      for (let k = 0; k < churn; ++k) {
        const i = slots[cursor++ % count];
        commands.destroy(items[i].id);
        const ticket = commands.node('replacement', group(i));
        commands.set(ticket, Local, xy(i));
        commands.set(ticket, Rect, size);
        commands.set(ticket, Sprite, { texture: tex });
        items[i] = ticket;
      }
    };
    const snapshot = () => {
      const stats = world.storageStats();
      return { nodes: world.pool(Hierarchy).size, textures: world.pool(Texture).size,
        refs: world.get(tex, Texture).refs, handles: web ? handles.size : null,
        typedBytes: stats.poolBytes + stats.cache.bytes, vertexCapacity: e.frame.vertices.byteLength };
    };
    const validate = () => {
      check(world.pool(Sprite).size === count && world.get(tex, Texture).refs === count, kind + ' ownership');
      const dx = Math.sin(e.time * Math.PI * 2);
      const active = new Set(slots.slice(0, moving));
      for (let i = 0; i < count; ++i) {
        const pose = world.get(items[i].id, Transform), { x, y } = xy(i);
        check(pose && Math.abs(pose.tx - x - (tree || active.has(i) ? dx : 0)) < 1e-6 &&
          pose.ty === y, kind + ' invalid world position at slot ' + i);
      }
      if (gl) {
        const image = new Uint8Array(width * width * 4);
        gl.readPixels(0, 0, width, width, gl.RGBA, gl.UNSIGNED_BYTE, image);
        for (let i = 0; i < count; ++i) {
          const offset = 4 * ((Math.floor(i / side) * 8 + 4) * width + i % side * 8 + 4);
          check(image[offset] === 255 && image[offset + 1] === 255 && image[offset + 2] === 255,
            kind + ' missing pixel at slot ' + i);
        }
        check(gl.getError() === gl.NO_ERROR, 'WebGL error');
      }
    };
    const add = (name, value) => (timings[name] ??= []).push(value);
    try {
      for (let i = 0; i < warmup; ++i) e.stepOnce();
      validate();
      const before = snapshot(), initial = world.storageStats().cache;
      const levelCount = e.tree.levels.length, maxWidth = Math.max(...e.tree.levels.map(level => level.length));
      let uploaded = 0, ranges = 0, draws = 0, transforms = 0, inherited = 0, quads = 0, peakHeap = 0;
      for (let i = 0; i < frames; ++i) {
        bytes = calls = indices = 0;
        const start = performance.now();
        const frame = e.stepOnce();
        add('frame', performance.now() - start);
        for (const [name, value] of e.schedule.timings) add(name, value);
        if (!web) peakHeap = Math.max(peakHeap, process.memoryUsage().heapUsed);
        check(frame.visible === count && frame.drawCalls === 1 && e.frame.count === count, kind + ' culling or batching');
        check(frame.transforms === (tree ? count + 1 : moving + churn) &&
          frame.quads === (tree ? count : moving + churn), kind + ' invalidation');
        if (churn) check(commands.last.length === churn * 5 && commands.last.every(c => c.status === 'executed'),
          'Dropped structural command');
        else check(frame.uploadBytes === frame.quads * 128, kind + ' vertex upload');
        if (gl) check(bytes === frame.uploadBytes && calls === frame.drawCalls && indices === 6 * count,
          kind + ' GPU counters disagree');
        uploaded += gl ? bytes : frame.uploadBytes;
        draws += gl ? calls : frame.drawCalls;
        ranges += e.frame.ranges.length;
        transforms += frame.transforms;
        inherited += frame.inherited;
        quads += frame.quads;
      }
      const cache = world.storageStats().cache;
      validate();
      check(JSON.stringify(snapshot()) === JSON.stringify(before), kind + ' resource growth');
      const matches = [...world.query(Motion, Local)].length;
      check(matches === (tree ? 1 : moving), 'Invalid motion query');
      return { counters: { levelCount, maxWidth, matches, replaced: churn,
        cacheHits: cache.hits - initial.hits, cacheBuilds: cache.builds - initial.builds,
        transforms, quads, inherited, uploaded, ranges, draws, ...before }, peakHeap: web ? null : peakHeap };
    } finally {
      e.dispose();
      check(!world.pool(Hierarchy).size && !world.pool(Texture).size && !handles.size, kind + ' disposal leak');
    }
  }

  const results = [];
  for (const kind of ['static', 'sparse', 'dense', 'churn', 'deep', 'wide']) {
    const timings = {}, runs = [];
    let counters;
    for (let r = 0; r < rounds; ++r) {
      const sample = run(kind, timings);
      counters ??= sample.counters;
      check(JSON.stringify(counters) === JSON.stringify(sample.counters), kind + ' unstable counters');
      runs.push({ ...ms(timings.frame.slice(-frames)), peakHeap: sample.peakHeap });
    }
    const cpuMs = Object.fromEntries(Object.entries(timings).map(([name, values]) => [name, ms(values)]));
    results.push({ kind, counters, runs, cpuMs });
  }
  return { resolution: [width, width], results };
}
