import { probeWeb } from './probe-web.js';

async function renderProbe() {
  const { Engine, Sprite, Texture } = await import('/src/index.js');
  const canvas = document.querySelector('canvas');
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: true });
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const calls = [], uploads = [];
  const draw = gl.drawElements, upload = gl.bufferSubData;
  gl.drawElements = function (...args) { calls.push(args[1]); return draw.apply(gl, args); };
  gl.bufferSubData = function (target, offset, data) {
    if (target === gl.ARRAY_BUFFER) uploads.push({ offset, bytes: data.byteLength });
    return upload.apply(gl, arguments);
  };
  function frame(e) {
    calls.length = uploads.length = 0;
    const stats = e.stepOnce();
    assert(stats.drawCalls === calls.length, 'Draw count');
    assert(stats.uploadBytes === uploads.reduce((n, op) => n + op.bytes, 0), 'Upload count');
    assert(gl.getError() === gl.NO_ERROR, 'GL error');
    return { draws: [...calls], uploads: [...uploads], bytes: stats.uploadBytes };
  }
  function rgba(x, y, w = 1, h = 1) {
    const pixels = new Uint8Array(w * h * 4);
    gl.readPixels(x, y, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    assert(gl.getError() === gl.NO_ERROR, 'Readback error');
    return pixels;
  }
  const check = (x, y, rgb) => {
    const p = rgba(x, y);
    assert(rgb.every((c, i) => Math.abs(p[i] - c) <= 1), 'Pixel ' + x + ',' + y + ': ' + p + ' != ' + rgb);
    return [...p];
  };
  const make = rendering => new Engine({ canvas, width: 64, height: 64, rendering });
  const red = [255, 0, 0], blue = [0, 0, 255], black = [0, 0, 0], white = [255, 255, 255];
  const color = rgb => ({ width: 2, height: 2, data: new Uint8Array(Array(4).fill([...rgb, 255]).flat()) });
  const result = { resolution: [64, 64] };
  // Compare the entire RGBA image against rebuilding the batches each frame.
  function animated(reuseBatches) {
    const e = make({ reuseBatches, textureSlots: 2, atlasSize: 16 });
    e.node().camera({ background: 0 });
    const mask = e.node().setSize(40, 35).mask();
    const a = e.texture('r', color([255, 0, 0])), b = e.texture('b', color([0, 0, 255]));
    e.node('', mask).setSize(44, 26).sprite(a, { mode: 'tiled', frameWidth: 11, frameHeight: 13 });
    e.node('', mask).setSize(18, 18).setPosition(12, 0).sprite(b).setOpacity(128);
    const output = [];
    for (let i = 0; i <= 6; ++i) {
      mask.setPosition(i - 3, i).setAngle(5 * i);
      const info = frame(e);
      assert(e.frame.reusedBatches === (reuseBatches && i > 0), 'Unexpected batch reuse ' + i);
      output.push({ info, image: rgba(0, 0, 64, 64) });
    }
    e.dispose();
    return output;
  }
  const full = animated(false), reused = animated(true);
  for (const [i, { info, image }] of reused.entries()) {
    assert(JSON.stringify(info) === JSON.stringify(full[i].info), 'Batch or upload mismatch ' + i);
    assert(image.every((byte, j) => byte === full[i].image[j]), 'Batch pixel mismatch ' + i);
    if (i) assert(image.some((byte, j) => byte !== reused[i - 1].image[j]), 'Animation did not move');
  }
  result.reuse = { frames: reused.length, reused: reused.length - 1, mismatches: 0,
    comparedBytes: reused.length * 64 * 64 * 4, sample: reused[1].info };
  let reference;
  for (const [mode, rendering] of [['single', {}], ['atlas', { atlasSize: 16 }], ['multi', { textureSlots: 2 }]]) {
    const e = make(rendering);
    e.node().camera({ background: 0 });
    const a = e.texture('a', color(red)), b = e.texture('b', color(blue));
    for (let i = 0; i < 8; ++i) e.node().setPosition(i * 8 - 28, 0).setSize(8, 32).sprite(i % 2 ? b : a);
    const info = frame(e), pixels = rgba(0, 0, 64, 64);
    check(4, 32, red);
    check(12, 32, blue);
    if (!reference) reference = pixels;
    const mismatches = pixels.reduce((n, v, i) => n + Number(reference[i] !== v), 0);
    assert(mismatches === 0 && calls.length === (mode === 'single' ? 8 : 1), mode + ' mismatch');
    const sourceBytes = [...e.world.query(Texture)].reduce((n, id) => n + e.textures.describe(id).rgbaBytes, 0);
    result[mode] = { ...info, mismatches, sourceBytes, atlasBytes: e.renderer.atlasBytes,
      atlasUploadBytes: e.renderer.atlasUploadBytes, vertexCapacity: e.frame.vertices.byteLength };
    assert(frame(e).bytes === 0 && !e.renderer.atlasUploadBytes, 'Non-static ' + mode);
    e.dispose();
  }
  {
    const e = make(), t = e.texture('white', color(white));
    e.node().camera({ background: 0 });
    const items = Array.from({ length: 5 }, (_, i) => e.node().setPosition((i - 2) * 10, 0).setSize(8, 8).sprite(t));
    const first = frame(e), stable = frame(e);
    items[2].set(Sprite, { color: 0xff0000 });
    const change = frame(e);
    const changes = e.frame.changes;
    assert(change.bytes === 128 && change.uploads[0].offset === 256 && stable.bytes === 0, 'Dirty color range');
    check(32, 32, red);
    check(42, 32, white);
    e.renderer.material('inverse', { shader: 'invert', blend: 'opaque' });
    items[2].set(Sprite, { material: 'inverse' });
    const material = frame(e);
    check(32, 32, [0, 255, 255]);
    assert(material.bytes === 0 && material.draws.length === 3, 'Material state');
    result.color = { first, stable, change, changes, material };
    e.dispose();
  }
  {
    const e = make(), t = e.texture('red', color(red));
    e.node().camera({ background: 0 });
    const outer = e.node().setSize(40, 32).mask(), inner = e.node('', outer).setSize(16, 50).mask();
    e.node('', inner).setSize(64, 64).sprite(t);
    e.node().setPosition(25, 25).setSize(8, 8).sprite(e.texture('blue', color(blue)));
    const stats = frame(e);
    result.masks = { ...stats, batches: e.frame.views[0].batches.map(b => [b.kind, b.depth]),
      samples: [check(32, 32, red), check(42, 32, black), check(32, 50, black), check(57, 57, blue)] };
    assert(stats.draws.length === 6 && !e.pick(42, 32) && !!e.pick(32, 32), 'Mask picking');
    e.dispose();
  }
  {
    const e = make(), target = e.renderTarget('offscreen', 32, 32);
    const output = e.node().camera({ mask: 2, depth: -2, background: 0 });
    const source = e.node().camera({ mask: 1, target, background: 0 });
    e.node().setPosition(0, 8).setSize(16, 8).sprite(e.texture('blue', color(blue)));
    e.node().setGroup(1).setSize(64, 64).sprite(target);
    const info = frame(e);
    assert(e.frame.passes[0].camera === source.id && e.frame.passes[1].camera === output.id, 'Pass order');
    result.offscreen = { ...info, passes: e.frame.passes, samples: [check(32, 48, blue), check(32, 16, black)] };
    source.camera({ mask: 3 });
    let cycle;
    try { e.step(); } catch (error) { cycle = error.message; }
    assert(/pass cycle/.test(cycle), 'Undetected feedback');
    result.offscreen.cycle = cycle;
    e.dispose();
  }
  {
    const e = make(), t = e.texture('tiles', color(red));
    e.node().camera({ background: 0 });
    const item = e.node().setSize(32, 32).sprite(t, { mode: 'sliced', left: 1, right: 1, top: 1, bottom: 1 });
    const sliced = frame(e);
    check(32, 32, red);
    item.set(Sprite, { mode: 'tiled', frameWidth: 12, frameHeight: 18 });
    const tiled = frame(e);
    check(47, 47, red);
    item.set(Sprite, { mode: 'filled', fillRange: 0.5 });
    const filled = frame(e);
    check(24, 32, red);
    check(40, 32, black);
    item.set(Sprite, { fillType: 2, fillRange: 0.25 });
    const radial = frame(e);
    check(40, 40, red);
    check(24, 40, black);
    item.sprite(e.texture('rotated', { width: 1, height: 2, data: new Uint8Array([...red, 255, ...blue, 255]) }),
      { rotated: 1, trimmed: 0, frameWidth: 2, frameHeight: 1, rawWidth: 4, rawHeight: 1 });
    const untrimmed = frame(e);
    check(26, 32, red);
    check(38, 32, blue);
    check(20, 32, black);
    assert(sliced.draws[0] === 54 && tiled.draws[0] === 36, 'Slice or tile count');
    result.modes = { sliced, tiled, filled, radial, untrimmed };
    e.dispose();
  }
  return result;
}

const result = await probeWeb('.m5', 'render', renderProbe);
console.log('Color edit', result.color.change, 'draws', result.single.draws, result.atlas.draws, result.multi.draws,
  'stencil', result.masks.batches, 'passes', result.offscreen.passes.length);
