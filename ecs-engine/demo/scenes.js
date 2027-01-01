import { Local } from '../src/index.js';
import { importCreator, spriteFrames } from '../src/creator.js';
import { artwork, paint } from './art.js';

let cached;
export function flight(e, input) {
  const textures = {};
  for (const [name, source] of Object.entries(cached ??= artwork())) textures[name] = e.texture(name, source);
  const root = e.node('Scene');
  const camera = e.node('Camera', root).setPosition(480, 320).camera();
  const image = (name, key, x, y, w, h, p = root) => {
    return e.node(name, p).setPosition(x, y).setSize(w, h).sprite(textures[key]);
  };
  image('Sky', 'sky', 480, 320, 960, 640);
  for (const [x, y, s] of [[80, 436, 0.8], [464, 527, 0.66], [843, 302, 1], [295, 322, 0.5]]) {
    image('Cloud', 'mist', x, y, s * 300, s * 50).setOpacity(105)
      .motion({ dx: 73, frequency: 0.022, phase: x });
  }
  for (const [x, y, s] of [[148, 290, 1], [258, 248, 0.69], [842, 289, 0.84]]) {
    const tower = image('Tower', 'tower', x, y, s * 32, s * 163).setAnchor(0.5, 1);
    image('Rotor', 'rotor', 0, 0, s * 159, s * 159, tower).setAngle(x).motion({ spin: -35 / s });
  }
  image('Forest', 'forest', 480, 320, 960, 640);
  const gems = [[385, 361], [530, 450], [702, 489], [815, 372], [617, 260]].map(([x, y], i) => {
    const node = image('Crystal ' + (i + 1), 'gem', x, y, 68, 68).motion({ dy: 9, frequency: 0.4, phase: i });
    return node.collider({ radius: 20, layer: 2, mask: 1 });
  });
  const pilot = e.node('Aircraft', root).setPosition(218, 382).collider({ radius: 43, layer: 1, mask: 2 });
  const body = image('Hull', 'plane', 0, 0, 179, 98, pilot).motion({ dy: 6, frequency: 0.6 });
  const prop = image('Propeller', 'prop', 80, 0, 18, 83, body);
  const result = { camera, focus: pilot, score: 0, total: gems.length, text: '点击画面或用方向键飞行，收集 5 枚晶体' };
  e.onUpdate = ({ time, inputs }, dt) => {
    for (const { type, key, point } of inputs) {
      if (type === 'pointerdown') input.target = point;
      else if (type === 'keydown') input.keys.add(key);
      else if (type === 'keyup') input.keys.delete(key);
      else if (type === 'blur') input.keys.clear();
    }
    if (!dt) return;
    const { x, y } = pilot.read(Local);
    const dx = Number(input.keys.has('ArrowRight')) - Number(input.keys.has('ArrowLeft'));
    const dy = Number(input.keys.has('ArrowUp')) - Number(input.keys.has('ArrowDown'));
    if (dx || dy) input.target = null;
    const dest = input.target;
    const k = 1 - Math.exp(-5 * dt);
    const nx = x + (dest ? (dest.x - x) * k : dx * dt * 285);
    const ny = y + (dest ? (dest.y - y) * k : dy * dt * 285);
    pilot.setPosition(Math.min(871, Math.max(90, nx)), Math.min(575, Math.max(65, ny)));
    pilot.setAngle(Math.min(15, Math.max(-15, (ny - y) * 0.08 / dt)));
    prop.setScale(1, 0.1 + Math.abs(Math.cos(time * 32)) * 0.9);
  };
  const pickups = new Map(gems.map(node => [node.id, node]));
  e.schedule.add('Collect', { reads: ['contacts'], before: ['Geometry'],
    access: { read: ['resource.contacts.events'], write: ['resource.commands', 'resource.score'] } }, ({ contacts }) => {
    for (const { type, a, b } of contacts.events) {
      if (type !== 'enter') continue;
      const gem = pickups.get(a === pilot.id ? b : a);
      if (!gem) continue;
      gem.destroy();
      pickups.delete(gem.id);
      ++result.score;
    }
    if (result.score === gems.length) result.text = '全部集齐！点击重置可再次飞行';
  });
  return result;
}

async function json(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error('无法读取 ' + url);
  return response.json();
}

export async function creator(e) {
  const entries = await Promise.all(['HelloWorld', 'singleColor'].map(async name => {
    const url = '/sample/Texture/' + name + '.png';
    return { url, meta: await json(url + '.meta') };
  }));
  const path = '/sample/Scene/helloworld.fire';
  const [asset, meta, script] = await Promise.all([json(path), json('/sample/Script/HelloWorld.js.meta'),
    import('/sample/Script/HelloWorld.js')]);
  e.scripts.register(meta, script.default);
  const scene = importCreator(e, asset, { path, frames: spriteFrames(entries) });
  await e.textures.ready();
  return { focus: scene.nodes.get(8), camera: scene.nodes.get(3), warnings: scene.warnings,
    text: 'helloworld.fire  ·  原始 HelloWorld.js 在 onLoad 中写入 Label' };
}

export function lesson(e) {
  const camera = e.node('Camera').setPosition(480, 320).camera({ background: 0x17212d });
  const root = e.node('Canvas');
  const make = (key, fill, labels) => e.texture(key, paint(768, 256, c => {
    labels.forEach((label, i) => {
      const x = i * 256;
      c.fillStyle = fill;
      c.beginPath(); c.roundRect(x + 8, 8, 240, 240, 32); c.fill();
      c.fillStyle = '#162330'; c.textAlign = 'center';
      c.font = 'bold 70px sans-serif'; c.fillText(label, x + 128, 132);
      c.font = '32px monospace'; c.fillText(key, x + 128, 182);
    });
  }));
  const h1 = make('H1', '#7ce4cf', ['A', 'A1', 'B1']), h2 = make('H2', '#ffc078', ['A2', 'B']);
  const card = (name, parent, texture, u, x, y) => e.node(name, parent)
    .setPosition(x, y).setSize(180, 180).sprite(texture, { u0: u / 3, u1: (u + 1) / 3 });
  const a = card('A', root, h1, 0, 188, 452);
  const b = card('B', root, h2, 1, 682, 452).setZ(1);
  card('A2', a, h2, 0, 183, -261).setZ(100);
  card('A1', a, h1, 1, -57, -261).setZ(-100);
  card('B1', b, h1, 2, 0, -261);
  return { focus: a, camera, text: 'A → A1 → A2 → B → B1　·　改变 A 的透明度，观察两个子节点' };
}
