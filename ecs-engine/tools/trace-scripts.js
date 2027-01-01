import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { serve } from './serve.js';
import { openBrowser } from './trace-runner.js';
import { checkSources, manifest, json, root } from './trace-input.js';

async function measure({ fixture, mode, replacement }) {
  const { Engine, Hierarchy, Label, Rect, Texture } = await import('/src/index.js');
  const { importCreator, spriteFrames } = await import('/src/creator.js');
  const { default: install } = await import('/sample/Script/HelloWorld.js');
  const canvas = document.querySelector('canvas');
  const read = path => fetch(path).then(r => r.json());
  const url = path => '/sample/' + path.slice('assets/'.length);
  const data = await read(url(fixture.scene));
  const entries = await Promise.all(fixture.textures.map(async path =>
    ({ url: url(path), meta: await read(url(path) + '.meta') })));
  const meta = await read('/sample/Script/HelloWorld.js.meta');
  const e = new Engine({ canvas }), log = [];
  try {
    if (mode !== 'unregistered') e.scripts.register(meta, install);
    e.scripts.onInvoke = (_, name) => log.push(name);
    const script = data.find(row => row.__type__ === fixture.scriptType);
    const index = script.label.__id__;
    if (mode === 'changed') script.text = replacement;
    if (mode === 'broken') script.label = { __id__: data.length + 1 };
    let scene;
    try {
      scene = importCreator(e, data, { path: fixture.scene, frames: spriteFrames(entries) });
    } catch (error) {
      if (mode !== 'broken') throw error;
      return { mode, path: error.path, index: error.index, field: error.field, log,
        nodes: e.world.pool(Hierarchy).size, textures: e.world.pool(Texture).size };
    }
    if (mode === 'broken') throw new Error('Broken reference accepted');
    await e.textures.ready();
    const gl = e.device.gl, original = gl.drawElements;
    let draws = 0;
    gl.drawElements = function (...args) { ++draws; return original.apply(gl, args); };
    e.stepOnce();
    const firstCalls = draws;
    const readback = () => {
      const pixels = new Uint8Array(e.width * e.height * 4);
      gl.readPixels(0, 0, e.width, e.height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      if (gl.getError()) throw new Error('Invalid framebuffer read');
      return pixels;
    };
    const pixels = readback(), label = scene.components.get(index), node = label.node;
    const state = node.read(Label), size = node.read(Rect);
    const linked = scene.instances.get(data.indexOf(script))?.label === label;
    const expected = mode === 'unregistered' ? fixture.expected.ecs :
      mode === 'changed' ? replacement : fixture.expected.creator;
    // Replace the engine-generated label with an independently drawn reference
    // canvas on the same sprite. Compare every framebuffer byte, then count ink.
    const ref = document.createElement('canvas');
    ref.width = Math.ceil(size.width);
    ref.height = Math.ceil(size.height);
    const ctx = ref.getContext('2d');
    ctx.font = state.size + 'px ' + state.font;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.fillText(expected, ref.width / 2, ref.height / 2);
    e.world.remove(node.id, Label);
    node.sprite(e.texture('reference', ref), { color: state.color });
    e.stepOnce();
    const reference = readback();
    node.removeSprite();
    e.stepOnce();
    const empty = readback();
    let differentBytes = 0, inkPixels = 0;
    for (let i = 0; i < pixels.length; ++i) {
      if (pixels[i] !== reference[i]) ++differentBytes;
      if (i % 4 === 0 && pixels[i] !== empty[i]) ++inkPixels;
    }
    return { mode, text: state.text, linked, log, firstCalls, inkPixels, differentBytes,
      width: size.width, requiredWidth: ctx.measureText(expected).width, diagnostics: scene.diagnostics };
  } finally { e.dispose(); }
}

await checkSources();
const server = await serve();
let browser;
try {
  browser = await openBrowser();
  const fixture = manifest.cases.find(f => f.id === 'hello'), replacement = 'ECS 2.4.15';
  const result = { version: (await json(join(root, 'package.json'))).version, chromium: browser.version(),
    backend: 'WebGL 1 / SwiftShader', resolution: [960, 640], script: 'assets/Script/HelloWorld.js', cases: [] };
  for (const mode of ['registered', 'changed', 'unregistered', 'broken']) {
    const page = await browser.newPage();
    const origin = 'http://127.0.0.1:' + server.address().port;
    await page.route('**/*', route => {
      const request = route.request().url();
      if (request === origin + '/') return route.fulfill({ contentType: 'text/html', body: '<canvas></canvas>' });
      return request.startsWith(origin + '/') ? route.continue() : route.abort();
    });
    await page.goto(origin);
    const row = await page.evaluate(measure, { fixture, mode, replacement });
    await page.close();
    result.cases.push(row);
    console.log(row);
    if (mode === 'broken') {
      assert.equal(row.field, 'label');
      assert.equal(row.path, fixture.scene);
      assert.deepEqual([row.nodes, row.textures, row.log], [0, 0, []]);
    } else {
      assert.equal(row.firstCalls, 3);
      assert.ok(row.inkPixels > 100);
      assert.equal(row.differentBytes, 0);
      const registered = mode !== 'unregistered';
      assert.equal(row.linked, registered);
      assert.equal(row.text, mode === 'changed' ? replacement : registered ? fixture.expected.creator : fixture.expected.ecs);
      assert.equal(row.diagnostics.length, registered ? 0 : 1);
      assert.deepEqual(row.log, registered ? ['onLoad', 'update', 'update', 'update'] : []);
      if (registered) assert.ok(row.width >= row.requiredWidth);
    }
  }
  assert.equal(new Set(result.cases.slice(0, 3).map(r => r.inkPixels)).size, 3);
  await checkSources();
  const dir = join(root, '.m3');
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, 'scripts.json'), JSON.stringify(result, null, 2) + '\n');
} finally {
  await browser?.close();
  server.close();
}
