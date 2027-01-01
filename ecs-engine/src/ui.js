import { component } from './ecs.js';
import { Hierarchy, Local, Rect, Sprite, Style } from './scene.js';

export const Align = Object.freeze({ TOP: 1, MID: 2, BOTTOM: 4, LEFT: 8, CENTER: 16, RIGHT: 32 });
export const Widget = component('Widget', {
  flags: 0, relative: 0, mode: 2, left: 0, right: 0, top: 0, bottom: 0,
  center: 0, mid: 0, lastWidth: -1, lastHeight: -1, version: 0
}, { transient: ['lastWidth', 'lastHeight', 'version'] });
export const Label = component('Label', {
  text: '', font: 'sans-serif', size: 20, color: 0xffffff, raster: null,
  wrap: 0, lineHeight: 0, align: 'center', cacheKey: '', labelRev: 0, rectRev: 0
}, { transient: ['labelRev', 'rectRev', 'cacheKey'] });
export const Layout = component('Layout', { direction: 'column', padding: 0, gap: 0, columns: 1 });

function arrange(world, tree, id) {
  const config = world.get(id, Layout);
  if (!config) return;
  const { direction, padding, gap } = config;
  const columns = direction === 'row' ? Infinity : direction === 'grid' ? Math.max(1, Math.floor(config.columns)) : 1;
  const box = world.get(id, Rect), left = -box.width * box.ax + padding;
  let x = left, y = box.height * (1 - box.ay) - padding, rowHeight = 0, col = 0;
  for (const child of tree.children.get(id) ?? []) {
    if (!world.get(child, Style).active) continue;
    const r = world.get(child, Rect), pose = world.get(child, Local);
    const w = Math.abs(r.width * pose.sx), h = Math.abs(r.height * pose.sy);
    world.set(child, Local, { x: x + w * (pose.sx < 0 ? 1 - r.ax : r.ax),
      y: y - h * (pose.sy < 0 ? r.ay : 1 - r.ay) });
    rowHeight = Math.max(rowHeight, h);
    x += w + gap;
    if (++col >= columns) { col = 0; x = left; y -= rowHeight + gap; rowHeight = 0; }
  }
}

function axis(origin, extent, size, anchor, scale, flags, relative, low, high, center, start, end, mid) {
  if (!scale) return null;
  if (scale < 0) anchor = 1 - anchor;
  const magnitude = Math.abs(scale);
  const min = origin + start * ((relative & low) ? extent : 1);
  const max = origin + extent - end * ((relative & high) ? extent : 1);
  if ((flags & low) && (flags & high)) size = Math.max(0, max - min) / magnitude;
  const length = size * magnitude;
  if (flags & low) return [min + length * anchor, size];
  if (flags & high) return [max - length * (1 - anchor), size];
  if (flags & center) {
    const offset = mid * ((relative & center) ? extent : 1);
    return [origin + extent / 2 + offset + (anchor - 0.5) * length, size];
  }
  return null;
}

// Walk parents first. Layout changes local pose and content size, never a world matrix.
export function layout({ world, tree, viewport: { width, height } }) {
  const widgets = world.pool(Widget), w = widgets.data;
  const hasLayout = world.pool(Layout).size > 0;
  if (!widgets.size && !hasLayout) return;
  const links = world.pool(Hierarchy), rects = world.pool(Rect), locals = world.pool(Local);
  for (const id of tree.draw) {
    const i = widgets.row(id);
    if (i < 0 || (w.version[i] === widgets.changed[i] && w.mode[i] === 0)) {
      if (hasLayout) arrange(world, tree, id);
      continue;
    }
    const p = links.data.parent[links.row(id)];
    const pr = rects.row(p), r = rects.row(id), l = locals.row(id);
    const box = rects.data, pose = locals.data;
    const pw = p ? box.width[pr] : width, ph = p ? box.height[pr] : height;
    const x = axis(p ? -pw * box.ax[pr] : 0, pw, box.width[r], box.ax[r], pose.sx[l],
      w.flags[i], w.relative[i], 8, 32, 16, w.left[i], w.right[i], w.center[i]);
    const y = axis(p ? -ph * box.ay[pr] : 0, ph, box.height[r], box.ay[r], pose.sy[l],
      w.flags[i], w.relative[i], 4, 1, 2, w.bottom[i], w.top[i], w.mid[i]);
    if (x) { world.set(id, Local, { x: x[0] }); world.set(id, Rect, { width: x[1] }); }
    if (y) { world.set(id, Local, { y: y[0] }); world.set(id, Rect, { height: y[1] }); }
    if (w.version[i] !== widgets.changed[i] || w.lastWidth[i] !== width || w.lastHeight[i] !== height) {
      widgets.touch(i);
      w.version[i] = widgets.changed[i];
      w.lastWidth[i] = width;
      w.lastHeight[i] = height;
    }
    if (hasLayout) arrange(world, tree, id);
  }
}

export function rasterize(text, width, height, size, font) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(width);
  canvas.height = Math.ceil(height);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'white';
  ctx.font = size + 'px ' + font;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillText(text, canvas.width / 2, canvas.height / 2);
  return canvas;
}

export function labels(engine) {
  const { world } = engine, pool = world.pool(Label), rects = world.pool(Rect);
  const data = pool.data;
  engine.text.sweep(world);
  for (let i = 0; i < pool.size; ++i) {
    const id = pool.entities[i], r = rects.row(id);
    if (data.labelRev[i] === pool.changed[i] && data.rectRev[i] === rects.changed[r]) continue;
    const width = rects.data.width[r], height = rects.data.height[r];
    const node = engine.ref(id);
    if (width > 0 && height > 0 && data.text[i]) {
      const args = [data.text[i], width, height, data.size[i], data.font[i]];
      const complex = !!data.wrap[i] || data.text[i].includes('\n') || data.align[i] !== 'center' || !!data.lineHeight[i];
      const key = 'label:' + JSON.stringify([...args, data.lineHeight[i], data.wrap[i], data.align[i],
        engine.text.version(data.font[i])]);
      if (data.cacheKey[i] === key && node.read(Sprite)) {
        node.set(Sprite, { color: data.color[i] });
      } else {
        const custom = data.raster[i] && data.raster[i] !== rasterize;
        let make;
        if (complex && !custom && typeof document !== 'undefined') {
          make = engine.text.compose(id, ...args, data.lineHeight[i] || data.size[i] * 1.2, data.wrap[i], data.align[i]);
        } else {
          engine.text.forget(id);
          make = () => {
            ++engine.text.rasterizations;
            return (data.raster[i] ?? rasterize)(...args);
          };
        }
        node.sprite(engine.texture(key, make), { color: data.color[i] });
        data.cacheKey[i] = key;
      }
    } else {
      data.cacheKey[i] = '';
      engine.text.forget(id);
      node.removeSprite();
    }
    // Remember the post-write stamp, so this cache update cannot dirty itself.
    pool.touch(i);
    data.labelRev[i] = pool.changed[i];
    data.rectRev[i] = rects.changed[r];
  }
}
