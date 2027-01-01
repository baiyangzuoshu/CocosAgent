import assert from 'node:assert/strict';
import { probeWeb } from './probe-web.js';

async function setup() {
  const { Engine, Label, Control, Sprite, Texture } = await import('/src/index.js');
  const canvas = document.querySelector('canvas');
  canvas.style.cssText = 'width:320px;height:200px;display:block';
  const e = new Engine({ canvas, width: 640, height: 400 });
  e.setDesignResolution(320, 200);
  e.input.bind();
  e.node().setPosition(160, 100).camera({ background: 0 });
  await e.text.loadFont('UITest', 'local("Arial")');
  const scroll = e.node().setPosition(100, 100).setSize(140, 100);
  const content = e.node('', scroll).setPosition(0, 20).setAnchor(0.5, 1).setSize(140, 120 * 50).layout({ gap: 10 });
  scroll.control('scroll', { content: content.id });
  const t = e.texture('pixel', { width: 1, height: 1, data: new Uint8Array([255, 255, 255, 255]) });
  const counts = { clicks: 0, cancel: 0 };
  let label;
  for (let i = 0; i < 120; ++i) {
    const button = e.node('Row ' + i, content).setSize(140, 40).sprite(t, { color: 0xff0000 }).control('button');
    button.on('click', () => { ++counts.clicks; button.set(Sprite, { color: 0x0000ff }); });
    button.on('pointercancel', () => ++counts.cancel);
    const text = e.node('Text', button).setSize(90, 36).label('按钮 ECS ' + i + '\n中文 ABC', {
      wrap: 1, size: 13, lineHeight: 16, font: 'UITest' });
    if (i === 0) label = text;
  }
  const edit = e.node().setPosition(250, 50).setSize(110, 28).label('', { size: 16 }).control('edit');
  const stats = () => ({ hits: e.text.hits, misses: e.text.misses, glyphs: e.text.glyphs,
    layouts: e.text.layouts, rasterizations: e.text.rasterizations });
  const step = () => {
    e.stepOnce();
    const gl = e.device.gl, p = new Uint8Array(4);
    gl.readPixels(80, 200, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p);
    if (gl.getError()) throw new Error('Rendering error');
    return { ...counts, pixel: [...p], offset: scroll.read(Control).offset, value: edit.read(Label).text,
      pointers: e.input.pointers };
  };
  const first = step(), initial = stats();
  label.set(Label, { color: 0xffff00 });
  step();
  const recolor = stats();
  label.set(Label, { text: '新内容 A\n换行 B' });
  step();
  const updated = stats();
  window.ui = { step, done() {
    scroll.destroy();
    edit.destroy();
    e.stepOnce();
    const result = { glyphs: e.text.glyphs, textures: e.world.pool(Texture).size, listeners: e.input.listeners,
      editors: document.querySelectorAll('input').length };
    e.dispose();
    return result;
  } };
  return { first, initial, recolor, updated, rows: 120 };
}

async function exercise(page) {
  const step = () => page.evaluate(() => window.ui.step());
  await page.mouse.click(100, 100);
  const tap = await step();
  await page.mouse.move(100, 100);
  await page.mouse.down();
  await page.mouse.move(100, 68, { steps: 3 });
  await page.mouse.up();
  const drag = await step();
  await page.mouse.click(100, 40);
  const outside = await step();
  await page.mouse.click(250, 150);
  await step();
  await page.keyboard.insertText('输入 ECS');
  const typed = await step();
  const released = await page.evaluate(() => window.ui.done());
  return { tap, drag, outside, typed, released };
}

const r = await probeWeb('.m6', 'ui', setup, undefined, exercise);
console.log(r);
assert.deepEqual(r.first.pixel, [255, 0, 0, 255]);
assert.deepEqual(r.tap.pixel, [0, 0, 255, 255]);
assert.deepEqual([r.tap.clicks, r.drag.clicks, r.drag.cancel, r.outside.clicks], [1, 1, 1, 1]);
assert.ok(Math.abs(r.drag.offset - 32) < 1e-4);
assert.equal(r.typed.value, '输入 ECS');
assert.equal(r.typed.pointers, 0);
assert.ok(r.initial.hits > 1000 && r.initial.glyphs < 50);
assert.deepEqual(r.initial, r.recolor);
assert.equal(r.updated.layouts - r.initial.layouts, 1);
assert.deepEqual(r.released, { glyphs: 0, textures: 0, listeners: 0, editors: 0 });
