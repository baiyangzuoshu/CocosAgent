import test from 'node:test';
import assert from 'node:assert/strict';
import { Engine, Control, Label, Local, Sprite, Rect, breakLines, Align } from '../src/index.js';
import { importCreator } from '../src/creator.js';

const pointer = (e, type, x = 100, y = 100, pointerId = 1) => e.sendInput({ type, pointerId, x, y });
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-5, actual + ' != ' + expected);
const tap = (e, x, y) => { pointer(e, 'pointerdown', x, y); pointer(e, 'pointerup', x, y); e.stepOnce(); };
function setup() {
  const e = new Engine({ width: 200, height: 200 });
  const camera = e.node().camera();
  const scroll = e.node('viewport').setSize(100, 80);
  const content = e.node('list', scroll).setSize(100, 300);
  const button = e.node('button', content).setSize(80, 60).control('button');
  scroll.control('scroll', { content: content.id });
  e.step();
  return { e, camera, button, content, scroll };
}

test('button bubbles once, scroll takes over a drag, leave and explicit cancellation suppress click', () => {
  const { e, button, scroll, content } = setup();
  const events = [];
  scroll.on('click', ev => events.push(ev.phase), { capture: true });
  button.on('click', ev => events.push(ev.phase));
  scroll.on('click', ev => events.push(ev.phase));
  button.on('pointercancel', () => events.push('cancel'));
  tap(e);
  assert.deepEqual(events.splice(0), ['capture', 'target', 'bubble']);
  pointer(e, 'pointerdown');
  pointer(e, 'pointermove', 100, 125);
  pointer(e, 'pointerup', 100, 125);
  e.step();
  close(scroll.read(Control).offset, 25);
  close(content.read(Local).y, 25);
  assert.deepEqual(events.splice(0), ['cancel']);
  pointer(e, 'pointerdown', 100, 125);
  pointer(e, 'pointercancel');
  pointer(e, 'pointerup', 100, 125);
  e.step();
  assert.deepEqual(events.splice(0), ['cancel']);
  assert.equal(e.input.pointers, 0);
  assert.equal(button.read(Control).pressed, 0);
  tap(e, 100, 145);
  assert.deepEqual(events, []);
  e.dispose();
});

test('two pointers use independent capture and released listeners cannot receive events', () => {
  const { e, button, scroll } = setup();
  const hits = [];
  const off = button.on('click', ev => { hits.push(ev.pointerId); ev.stopPropagation(); });
  scroll.on('click', () => assert.fail('unexpected bubble'));
  for (const id of [1, 2]) pointer(e, 'pointerdown', 100, 100, id);
  e.step();
  assert.equal(e.input.pointers, 2);
  pointer(e, 'pointercancel', 100, 100, 1);
  e.step();
  assert.equal(button.read(Control).pressed, 1);
  pointer(e, 'pointerup', 100, 100, 2);
  e.step();
  assert.deepEqual(hits, [2]);
  button.setInteractable(false);
  tap(e);
  button.setInteractable(true);
  pointer(e, 'pointerdown');
  e.step();
  scroll.active = false;
  scroll.active = true;
  pointer(e, 'pointerup');
  e.step();
  assert.deepEqual(hits, [2]);
  off();
  scroll.destroy();
  e.step();
  assert.equal(e.input.listeners, 0);
  assert.equal(e.input.pointers, 0);
  assert.equal(e.input.hit(100, 100), null);
  e.dispose();
});

test('topmost eligible node is located through letterbox, camera viewport and inverse transform', () => {
  const e = new Engine({ width: 400, height: 200 });
  e.setDesignResolution(200, 200);
  const cam = e.node().camera();
  const parent = e.node().setScale(2).setAngle(90);
  e.node('lower', parent).setSize(10, 10).setPosition(10, 0).control('button');
  const top = e.node('upper', parent).setSize(10, 10).setPosition(10, 0).control('button');
  let local;
  top.on('click', ev => { local = ev.local; });
  e.step();
  tap(e, 200, 124);
  assert.ok(Math.abs(local.x - 2) < 1e-5 && Math.abs(local.y) < 1e-5);
  assert.equal(e.input.hit(40, 100), null);
  cam.camera({ x: 0.5, width: 0.5, zoom: 2 });
  e.resize(800, 400);
  e.step();
  assert.equal(e.input.hit(500, 280).id, top.id);
  assert.equal(e.input.hit(400, 240), null);
  top.setOpacity(0);
  e.step();
  assert.notEqual(e.input.hit(500, 280).id, top.id);
  e.dispose();
});

test('toggle, slider, progress and input controls write ECS state and notify changes', () => {
  const e = new Engine({ width: 200, height: 200 });
  e.node().camera();
  const toggle = e.node().setSize(80, 40).control('toggle');
  const bar = e.node().setSize(80, 10).setPosition(0, 55).sprite(e.texture('p', {})).control('progress');
  const slider = e.node().setPosition(0, -50).setSize(100, 20).control('slider');
  slider.on('change', ev => bar.setValue(ev.value));
  const edit = e.node().setPosition(0, 80).setSize(90, 28).label('', { raster: text => ({ text }) })
    .control('edit', { maxLength: 4 });
  e.step();
  tap(e);
  assert.equal(toggle.read(Control).checked, 1);
  tap(e, 125, 50);
  close(slider.read(Control).value, 0.75);
  close(bar.read(Sprite).fillRange, 0.75);
  tap(e, 100, 180);
  e.sendInput({ type: 'text', id: edit.id, text: '输入😀abc' });
  e.step();
  assert.equal(edit.read(Label).text, '输入😀a');
  edit.setInteractable(false);
  e.sendInput({ type: 'text', id: edit.id, text: 'stale' });
  e.step();
  assert.equal(edit.read(Control).text, '输入😀a');
  e.dispose();
});

test('grid anchors, parent resize and mixed grapheme wrapping behave deterministically', () => {
  const e = new Engine();
  const parent = e.node().setSize(100, 100).layout({ direction: 'grid', columns: 2, padding: 5, gap: 10 });
  const cells = Array.from({ length: 3 }, () => e.node('', parent).setSize(30, 20).setAnchor(0, 1));
  const nested = e.node('', cells[0]).widget({ flags: Align.LEFT | Align.RIGHT, mode: 1 });
  e.step();
  assert.deepEqual(cells.map(n => [n.read(Local).x, n.read(Local).y]), [[-45, 45], [-5, 45], [-45, 15]]);
  assert.equal(nested.read(Rect).width, 30);
  cells[0].setSize(45, 20);
  e.step();
  assert.equal(nested.read(Rect).width, 45);
  const lines = breakLines('中文A😀é\n下一行', 2, true, () => 1);
  assert.deepEqual(lines.map(l => l.chars.join('')), ['中文', 'A😀', 'é', '下一', '行']);
  e.dispose();
});

test('control import resolves scroll content after child allocation and rejects a missing reference', () => {
  const e = new Engine();
  const records = [{ __type__: 'cc.Prefab', data: { __id__: 1 } },
    { __type__: 'cc.Node', _children: [{ __id__: 2 }], _components: [{ __id__: 3 }] },
    { __type__: 'cc.Node', _contentSize: { width: 30, height: 120 }, _components: [{ __id__: 4 }] },
    { __type__: 'cc.ScrollView', _content: { __id__: 2 } }, { __type__: 'cc.Button' }];
  const scene = importCreator(e, records);
  assert.equal(scene.root.read(Control).content, scene.nodes.get(2).id);
  assert.equal(scene.nodes.get(2).read(Control).kind, 'button');
  records[3]._content.__id__ = 123;
  assert.throws(() => importCreator(e, records), { index: 3, field: '_content' });
  e.dispose();
});
