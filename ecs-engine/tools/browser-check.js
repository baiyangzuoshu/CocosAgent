// Optional local regression. Supply PLAYWRIGHT_PATH if Playwright is not local.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { serve } from './serve.js';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const server = await serve();
let browser;
try {
  browser = await chromium.launch({
    headless: true, executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-background-networking']
  });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1010 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
  const url = 'http://127.0.0.1:' + server.address().port;
  await page.route('**/*', route => route.request().url().startsWith(url + '/') ? route.continue() : route.abort());
  page.setDefaultTimeout(30000);
  await page.goto(url);
  const wait = name => page.waitForFunction(key => window.preview?.mode === key, name);
  const capture = async name => {
    if (process.env.SCREEN_DIR) await page.screenshot({ path: join(process.env.SCREEN_DIR, name + '.png'), fullPage: true });
  };
  const snapshot = () => page.evaluate(() => {
    const { engine } = window.preview, gl = engine.device.gl;
    let calls = 0;
    const draw = gl.drawElements;
    gl.drawElements = function (...args) { ++calls; return draw.apply(gl, args); };
    try { engine.step(0); } finally { gl.drawElements = draw; }
    const pixel = (x, y) => {
      const rgba = new Uint8Array(4);
      gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
      return [...rgba];
    };
    return { ...engine.stats, calls, batches: engine.frame.views[0].batches.map(x => x.count),
      bg: pixel(4, 4), center: pixel(480, 370), logo: pixel(528, 369),
      card: pixel(188, 452), error: gl.getError() };
  });
  await wait('flight');
  await page.click('#play');
  const initial = await snapshot();
  assert.equal(initial.error, 0);
  assert.equal(initial.calls, initial.drawCalls);
  assert.ok(initial.visible > 12);
  assert.notDeepEqual(initial.bg, initial.center);
  await capture('flight');
  const before = await page.evaluate(() => window.preview.engine.time);
  await page.click('#step');
  const after = await page.evaluate(() => window.preview.engine.time);
  assert.ok(Math.abs(after - before - 1 / 60) < 1e-6);
  const rect = await page.locator('canvas').boundingBox();
  for (const [x, y] of [[385, 361], [530, 450], [702, 489], [815, 372], [617, 260]]) {
    await page.mouse.click(rect.x + rect.width * x / 960, rect.y + rect.height * (1 - y / 640));
    await page.evaluate(() => { for (let i = 0; i < 7; ++i) window.preview.draw(0.1); });
  }
  assert.equal(await page.evaluate(() => window.preview.scene.score), 5);
  await page.click('[data-scene="creator"]');
  await wait('creator');
  await page.click('#play');
  const imported = await snapshot();
  assert.deepEqual(await page.evaluate(() => window.preview.scene.warnings), []);
  assert.equal(imported.error, 0);
  assert.equal(imported.visible, 3);
  assert.equal(imported.uploadBytes, 0);
  assert.equal(imported.transforms, 0);
  assert.deepEqual(imported.bg, [27, 38, 46, 255]);
  // The center is transparent. Pixel (528,369) samples halfway between
  // opaque texels (179,127) and (180,127) on the 175px-wide quad.
  assert.deepEqual(imported.bg, imported.center);
  assert.ok([139, 145, 154, 255].every((v, i) => Math.abs(v - imported.logo[i]) <= 1),
    'Unexpected logo color ' + imported.logo);
  assert.equal(imported.calls, 3);
  await capture('creator');
  await page.click('[data-scene="lesson"]');
  await wait('lesson');
  await page.click('#play');
  const ordered = await snapshot();
  assert.deepEqual(ordered.batches, [2, 2, 1]);
  assert.equal(ordered.calls, 3);
  assert.notDeepEqual(ordered.bg, ordered.card);
  const stage = await page.locator('#game').boundingBox();
  await page.mouse.click(stage.x + stage.width * 131 / 960, stage.y + stage.height * (1 - 191 / 640));
  assert.match(await page.locator('#entity').textContent(), /^A1 /);
  assert.equal(await page.locator('#row').textContent(), '5');
  assert.equal(await page.locator('#order').textContent(), '2');
  const a = await page.locator('#nodes option').filter({ hasText: / · A$/ }).getAttribute('value');
  assert.ok(a);
  await page.selectOption('#nodes', a);
  assert.match(await page.locator('#entity').textContent(), /^A /);
  await capture('lesson');
  const range = async (id, value) => page.locator(id).evaluate((el, v) => {
    el.value = String(v);
    el.dispatchEvent(new Event('input'));
  }, value);
  await range('#opacity', 0);
  const hidden = await snapshot();
  assert.equal(hidden.visible, 2);
  assert.equal(hidden.calls, 2);
  assert.deepEqual(hidden.bg, hidden.card);
  await range('#opacity', 255);
  await range('#zoom', 160);
  assert.equal((await snapshot()).error, 0);
  const restore = await page.evaluate(async () => {
    const e = window.preview.engine;
    const ext = e.device.gl.getExtension('WEBGL_lose_context');
    if (!ext) return false;
    const waitEvent = name => new Promise(resolve => e.canvas.addEventListener(name, resolve, { once: true }));
    const lost = waitEvent('webglcontextlost');
    ext.loseContext();
    await lost;
    await new Promise(resolve => setTimeout(resolve, 100));
    const restored = waitEvent('webglcontextrestored');
    ext.restoreContext();
    await Promise.race([restored, new Promise((_, reject) => setTimeout(() => reject(Error('restore timeout')), 5000))]);
    return e.step(0).textures === 2;
  });
  assert.equal(restore, true);
  await range('#zoom', 100);
  const restored = await snapshot();
  assert.equal(restored.calls, 3);
  assert.equal(restored.error, 0);
  assert.deepEqual(restored.card, ordered.card);
  // Read a mixed pixel to check painter order as well as the submitted counts.
  const blend = await page.evaluate(async () => {
    const { Engine } = await import('/src/index.js');
    const canvas = document.createElement('canvas');
    const engine = new Engine({ canvas, width: 32, height: 32 });
    const gl = engine.device.gl;
    const white = () => ({ width: 1, height: 1, data: new Uint8Array([255, 255, 255, 255]) });
    const t1 = engine.texture('H1', white()), t2 = engine.texture('H2', white());
    engine.node('Cam').camera();
    const red = engine.node('red').setSize(32, 32).sprite(t1, { color: 0xff0000 });
    const parent = engine.node('P').setOpacity(128);
    engine.node('blue', parent).setSize(32, 32).sprite(t2, { color: 0x0000ff });
    const read = () => {
      engine.step();
      const rgba = new Uint8Array(4);
      gl.readPixels(16, 16, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
      return [...rgba];
    };
    const first = read();
    red.setZ(1);
    const last = read();
    const error = gl.getError();
    engine.dispose();
    return { first, last, error };
  });
  assert.equal(blend.error, 0);
  assert.ok(Math.abs(blend.first[0] - 127) <= 1 && Math.abs(blend.first[2] - 128) <= 1);
  assert.deepEqual(blend.last, [255, 0, 0, 255]);
  await page.setViewportSize({ width: 375, height: 810 });
  await page.click('[data-scene="flight"]');
  await wait('flight');
  await page.click('#play');
  await capture('mobile');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await page.click('#reset');
  await wait('flight');
  assert.equal(await page.evaluate(() => window.preview.scene.score), 0);
  assert.deepEqual(errors, []);
  console.log('WebGL OK', JSON.stringify({ flight: initial, creator: imported, lesson: ordered, restored: restore, blend }));
} finally {
  await browser?.close();
  server.close();
}
