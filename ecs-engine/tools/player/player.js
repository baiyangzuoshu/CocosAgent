import { Engine, registerFrames } from './src/index.js';
import { inspect } from './report.js';
import register from './registry.js';
import setup from './adapter.js';

const canvas = document.querySelector('canvas'), status = document.querySelector('#status');
const address = path => new URL(path, import.meta.url).href;
async function json(path, signal) {
  const response = await fetch(address(path), { signal });
  if (!response.ok) throw new Error(path + ' · HTTP ' + response.status);
  return response.json();
}

function explain(error) {
  status.hidden = false;
  status.textContent = '载入失败 · ' + error.message;
  console.error(error);
}

async function boot() {
  const project = await json('manifest.json');
  const e = new Engine({ canvas });
  register(e.scripts);
  for (const entry of project.assets) {
    if (entry.kind === 'texture') {
      registerFrames(e.assets, [{ meta: entry.meta, url: address(entry.url) }]);
    } else {
      e.assets.register({ ...entry, load: ({ signal }) => json(entry.url, signal) });
    }
  }

  const fit = () => {
    const scale = Math.min(innerWidth / e.width, innerHeight / e.height);
    canvas.style.width = Math.floor(scale * e.width) + 'px';
    canvas.style.height = Math.floor(scale * e.height) + 'px';
  };
  let busy = false, index = -1, switches = 0;
  async function go(next) {
    if (busy || next === index || e.disposed) return;
    busy = true;
    status.textContent = '正在载入…';
    status.hidden = false;
    try {
      const scene = await e.scenes.load(project.scenes[next]);
      const check = item => {
        if (item.warnings.length) throw new Error(item.path + ' · ' + item.warnings.join(', '));
        for (const child of item.prefabs) check(child);
      };
      check(scene);
      setup({ engine: e, scene, index: next, go });
      fit();
      e.step(0);
      index = next;
      ++switches;
      record?.('scene');
      status.hidden = true;
    } catch (error) {
      if (!e.disposed) explain(error);
    } finally { busy = false; }
  }

  e.input.bind();
  const visibility = () => {
    if (document.hidden) e.pause();
    else e.resume();
  };
  document.addEventListener('visibilitychange', visibility);
  const record = inspect(e, () => ({ index, switches, busy }));
  window.addEventListener('resize', fit);
  window.addEventListener('pagehide', event => {
    if (event.persisted) e.pause();
    else e.dispose();
  });
  window.addEventListener('pageshow', visibility);
  if (document.hidden) e.pause();

  await go(0);
  if (index === 0) e.start();
  else e.dispose();
}

boot().catch(explain);
