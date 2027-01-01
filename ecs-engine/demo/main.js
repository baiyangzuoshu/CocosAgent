import { Engine, Hierarchy, Style, Camera, Transform } from '../src/index.js';
import { flight, creator, lesson } from './scenes.js';

const scenes = { flight, creator, lesson };
const $ = id => document.getElementById(id);
const canvas = $('game'), tabs = [...document.querySelectorAll('[data-scene]')];
const input = { keys: new Set(), target: null };
const palette = ['#94e0cd', '#f4ba75', '#a3b9fc', '#e79298', '#89c7e5', '#c7a8ee', '#a5cf8f', '#f4d497'];
let engine, scene, mode, running = false, loading = false;
let count, lastPaint, batchKey, elapsed, samples;
let nodeVersion;
const metrics = [
  ['drawCalls', '绘制调用'], ['visible', '可见精灵'], ['culled', '视野外'],
  ['transforms', '矩阵更新'], ['quads', '几何更新'], ['uploadBytes', '顶点上传 B']
];
for (const [key, label] of metrics) {
  const box = document.createElement('div');
  const value = document.createElement('span');
  value.className = 'num';
  value.id = key;
  const text = document.createElement('small');
  text.textContent = label;
  box.append(value, text);
  $('stats').append(box);
}

function setRunning(go) {
  running = go;
  $('play').textContent = go ? 'Ⅱ  暂停' : '▶  继续';
  $('status').textContent = go ? '运行中' : '已暂停';
  $('status').classList.toggle('paused', !go);
  if (go) engine.start();
  else engine.stop();
}

function selectNode(node) {
  scene.focus = node;
  $('nodes').value = String(node.id);
  $('entity').textContent = node.read(Hierarchy).name + ' · E' + node.id;
  $('alpha').textContent = $('opacity').value = node.read(Style).opacity;
  const t = node.read(Transform);
  $('xy').textContent = t.tx.toFixed(1) + ', ' + t.ty.toFixed(1);
  $('row').textContent = engine.world.pool(Hierarchy).row(node.id);
  const order = engine.frame.views[0]?.visible.indexOf(node.id) ?? -1;
  $('order').textContent = order < 0 ? '—' : order + 1;
}

function inspect() {
  ++count;
  ++samples;
  for (const [name, ms] of engine.schedule.timings) elapsed.set(name, (elapsed.get(name) ?? 0) + ms);
  if (nodeVersion !== engine.tree.version) {
    nodeVersion = engine.tree.version;
    const nodes = engine.tree.draw.map(id => {
      const name = engine.world.get(id, Hierarchy).name;
      return new Option('E' + id + ' · ' + name, String(id));
    });
    $('nodes').replaceChildren(...nodes);
    if (!scene.focus.alive) scene.focus = engine.ref(engine.tree.draw[0]);
    lastPaint = -Infinity;
  }
  const now = performance.now();
  if (running && now - lastPaint < 180) return;
  lastPaint = now;
  selectNode(scene.focus);
  $('frame').textContent = '#' + count;
  for (const [key] of metrics) $(key).textContent = engine.stats[key];
  $('score').textContent = scene.total ? '晶体  ' + scene.score + ' / ' + scene.total : '';
  $('hint').textContent = scene.text;
  const batches = engine.frame.views.flatMap(v => v.batches);
  const signature = batches.map(b => b.texture + '-' + b.count).join('/');
  if (batchKey !== signature) {
    batchKey = signature;
    const colors = new Map();
    $('batches').replaceChildren();
    for (const b of batches) {
      const tile = document.createElement('span');
      if (!colors.has(b.texture)) colors.set(b.texture, palette[colors.size % palette.length]);
      tile.style.background = colors.get(b.texture);
      tile.style.flexGrow = b.count;
      tile.textContent = b.count;
      tile.title = '纹理 E' + b.texture + ' · ' + (b.count * 6) + ' 个索引';
      $('batches').append(tile);
    }
    if (!batches.length) $('batches').textContent = '无可见批次';
  }
  const peak = Math.max(0.001, ...elapsed.values());
  const rows = [];
  for (const [name, ms] of elapsed) {
    const row = document.createElement('div'), bar = document.createElement('i'), value = document.createElement('b');
    bar.style.width = (ms / peak * 100) + '%';
    value.textContent = (ms / samples).toFixed(3);
    row.append(name, bar, value);
    rows.push(row);
  }
  $('systems').replaceChildren(...rows);
  samples = 0;
  elapsed.clear();
}

function draw(dt = 0) {
  lastPaint = -Infinity;
  engine.step(dt);
}

async function load(name) {
  if (loading) return;
  loading = true;
  window.preview = null;
  $('message').hidden = false;
  $('message').textContent = '加载场景…';
  try {
    running = false;
    engine?.dispose();
    input.keys.clear();
    input.target = null;
    mode = name;
    count = samples = 0;
    elapsed = new Map();
    nodeVersion = null;
    batchKey = null;
    engine = new Engine({ canvas });
    scene = await scenes[name](engine, input);
    engine.input.bind(canvas, {
      keys: mode === 'flight' ? ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'] : [],
      intercept(event) {
        if (!window.preview) return true;
        if (mode === 'flight') return false;
        if (event.type === 'pointerdown') {
          const node = engine.pick(event.x, event.y);
          if (node) selectNode(node);
        }
        return true;
      }
    });
    engine.onFrame = inspect;
    for (const tab of tabs) {
      tab.setAttribute('aria-pressed', String(tab.dataset.scene === name));
      if (tab.dataset.scene === name) $('name').textContent = tab.textContent;
    }
    canvas.classList.toggle('fly', name === 'flight');
    $('resolution').textContent = engine.width + ' × ' + engine.height;
    $('zoom').value = scene.camera.read(Camera).zoom * 100;
    $('ratio').textContent = '1.00×';
    const warnings = scene.warnings ?? [];
    $('warnings').hidden = !warnings.length;
    $('warnings').querySelector('summary').textContent = warnings.length + ' 个组件未执行，查看导入记录';
    $('warnings').querySelector('pre').textContent = warnings.join('\n');
    draw();
    setRunning(true);
    $('message').hidden = true;
    window.preview = { engine, scene, mode, draw };
  } catch (error) {
    $('status').textContent = '加载失败';
    $('message').textContent = error.message;
    console.error(error);
  } finally {
    loading = false;
  }
}

for (const tab of tabs) tab.onclick = () => load(tab.dataset.scene);
$('nodes').onchange = e => {
  if (window.preview) selectNode(engine.ref(Number(e.target.value)));
};
$('reset').onclick = () => load(mode);
$('play').onclick = () => { if (window.preview) setRunning(!running); };
$('step').onclick = () => {
  if (!window.preview) return;
  setRunning(false);
  lastPaint = -Infinity;
  engine.stepOnce();
};
$('opacity').oninput = e => {
  if (!window.preview) return;
  $('alpha').textContent = e.target.value;
  scene.focus.setOpacity(Number(e.target.value));
  draw();
};
$('zoom').oninput = e => {
  if (!window.preview) return;
  const zoom = Number(e.target.value) / 100;
  $('ratio').textContent = zoom.toFixed(2) + '×';
  scene.camera.camera({ zoom });
  draw();
};
window.addEventListener('pagehide', event => { if (!event.persisted) engine?.dispose(); });
load('flight');
