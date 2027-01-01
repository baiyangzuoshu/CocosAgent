import { Hierarchy, Texture, Label, Animation, Local } from './src/index.js';

// Opt-in, local measurements. Only ?report persists one previous run in
// sessionStorage, so a reload can be checked without a desktop debugger.
export function inspect(engine, current) {
  const query = new URL(location.href).searchParams;
  const display = query.has('report');
  if (!display && !query.has('inspect')) return;
  const e = engine, { world } = e, frames = [], transitions = [];
  const key = 'ecs:' + location.pathname + ':' + import.meta.url;
  let firstFrameMs, last, previous, peakJSHeapBytes = null;
  const sampleHeap = () => {
    const used = performance.memory?.usedJSHeapSize;
    if (Number.isFinite(used) && used > 0) peakJSHeapBytes = Math.max(peakJSHeapBytes ?? 0, used);
  };
  if (display) {
    try { previous = JSON.parse(sessionStorage.getItem(key)); } catch { /* Private mode. */ }
  }
  const resources = () => ({ ...e.assets.stats(), nodes: world.pool(Hierarchy).size,
    textures: world.pool(Texture).size, listeners: e.input.listeners, voices: e.audio.count,
    bodies: e.physics.size, observers: e.lifecycle.size });
  const record = event => {
    sampleHeap();
    const { index } = current();
    transitions.push({ event, index, tick: e.clock.tick, paused: e.clock.paused, resources: resources(),
      labels: [...world.query(Label)].map(id => world.get(id, Label).text), drawCalls: e.stats.drawCalls });
    if (transitions.length > 64) transitions.shift();
  };
  e.onFrame = () => {
    if (e.clock.paused) return;
    const now = performance.now();
    if (last === undefined || e.clock.frame % 15 === 0) sampleHeap();
    if (firstFrameMs === undefined && e.stats.drawCalls) firstFrameMs = now;
    const cpu = [...e.schedule.timings.values()].reduce((sum, n) => sum + n, 0);
    frames.push({ cpu, interval: last === undefined ? undefined : now - last });
    last = now;
    if (frames.length > 240) frames.shift();
  };
  document.addEventListener('visibilitychange', () => {
    last = undefined;
    record(document.visibilityState);
  });
  const percentile = (field, fraction) => {
    const values = frames.map(frame => frame[field]).filter(Number.isFinite).sort((a, b) => a - b);
    return values[Math.ceil(fraction * values.length) - 1] ?? 0;
  };
  const snapshot = () => ({
    ...current(), revision: new URL('.', import.meta.url).pathname.split('/').at(-2),
    agent: navigator.userAgent, viewport: [innerWidth, innerHeight, devicePixelRatio],
    paused: e.clock.paused, tick: e.clock.tick, dropped: e.clock.dropped, firstFrameMs, peakJSHeapBytes,
    samples: frames.length, cpuP50: percentile('cpu', 0.5), cpuP95: percentile('cpu', 0.95),
    intervalP50: percentile('interval', 0.5), intervalP95: percentile('interval', 0.95),
    labels: [...world.query(Label)].map(id => world.get(id, Label).text),
    animated: [...world.query(Animation)].map(id => world.get(id, Local)),
    stats: { ...e.stats }, resources: resources(), transitions: structuredClone(transitions),
    error: e.device.gl.getError()
  });
  window.ecsReport = () => ({ ...snapshot(), previous });
  if (display) {
    const control = document.createElement('button'), log = document.createElement('textarea');
    control.textContent = '查看本机报告';
    control.style.cssText = 'position:fixed;right:8px;top:8px;padding:8px;z-index:2';
    log.style.cssText = 'position:fixed;inset:12%;width:76%;height:76%;z-index:1';
    log.hidden = log.readOnly = true;
    log.setAttribute('aria-label', '本机运行报告');
    control.onclick = () => {
      log.hidden = !log.hidden;
      control.textContent = log.hidden ? '查看本机报告' : '返回画面';
      if (!log.hidden) {
        log.value = JSON.stringify(window.ecsReport(), null, 2);
        log.select();
      }
    };
    document.body.append(control, log);
    window.addEventListener('pagehide', () => {
      try { sessionStorage.setItem(key, JSON.stringify(snapshot())); } catch { /* Private mode. */ }
    });
  }
  return record;
}
