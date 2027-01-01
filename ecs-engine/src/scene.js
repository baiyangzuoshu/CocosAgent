import { component } from './ecs.js';

export const Hierarchy = component('Hierarchy', { parent: 0, z: 0, arrival: 0, name: '' },
  { entities: ['parent'], transient: ['arrival'] });
export const Local = component('Local', { x: 0, y: 0, angle: 0, sx: 1, sy: 1, skewX: 0, skewY: 0 });
export const Style = component('Style', { active: 1, opacity: 255, group: 0 });
export const Transform = component('Transform', {
  a: 1, b: 0, c: 0, d: 1, tx: 0, ty: 0, localRev: 0, parentId: 0, parentRev: 0
}, { entities: ['parentId'], serialize: false });
export const Inherited = component('Inherited', {
  active: 1, alpha: 1, mask: 1, styleRev: 0, parentId: 0, parentRev: 0
}, { entities: ['parentId'], serialize: false });
export const Rect = component('Rect', { width: 1, height: 1, ax: 0.5, ay: 0.5 });
export const Sprite = component('Sprite', {
  texture: 0, color: 0xffffff, u0: 0, v0: 0, u1: 1, v1: 1, additive: 0, material: 'default',
  mode: 'simple', rotated: 0, trimmed: 1, frameWidth: 0, frameHeight: 0, rawWidth: 0, rawHeight: 0,
  offsetX: 0, offsetY: 0, left: 0, right: 0, top: 0, bottom: 0,
  fillType: 0, fillStart: 0, fillRange: 1, centerX: 0.5, centerY: 0.5
}, { entities: ['texture'] });
export const Mask = component('Mask', { enabled: 1 });
export const Camera = component('Camera', {
  zoom: 1, mask: 0xffffffff, depth: 0, x: 0, y: 0, width: 1, height: 1,
  clear: 1, background: 0x101c2b, target: 0
}, { entities: ['target'] });
export const Quad = component('Quad', {
  x: 0, y: 0, ux: 0, uy: 0, vx: 0, vy: 0,
  left: 0, bottom: 0, right: 0, top: 0, transformRev: 0, rectRev: 0
}, { serialize: false });
export const Motion = component('Motion', {
  x: 0, y: 0, angle: 0, dx: 0, dy: 0, spin: 0, frequency: 1, phase: 0
});

const radians = Math.PI / 180;

export function animate({ world, time }) {
  const motion = world.pool(Motion), m = motion.data;
  const local = world.pool(Local), l = local.data;
  world.forEach([Motion, Local], id => {
    const i = motion.row(id), j = local.row(id);
    const wave = Math.sin(time * m.frequency[i] * Math.PI * 2 + m.phase[i]);
    const x = m.x[i] + m.dx[i] * wave, y = m.y[i] + m.dy[i] * wave;
    const angle = (m.angle[i] + m.spin[i] * time) % 360;
    if (l.x[j] === x && l.y[j] === y && l.angle[j] === angle) return;
    l.x[j] = x;
    l.y[j] = y;
    l.angle[j] = angle;
    local.touch(j);
  });
}

// Rebuild both indices only when edges or sibling order change. The stack is
// explicit so a long scene chain does not depend on the JS recursion limit.
export function indexHierarchy({ world, tree, stats }) {
  const links = world.pool(Hierarchy);
  if (tree.version === links.version) return;
  const h = links.data, children = new Map([[0, []]]);
  for (let i = 0; i < links.size; ++i) {
    const p = h.parent[i];
    if (p && links.row(p) < 0) throw new Error('Orphan node ' + links.entities[i]);
    if (!children.has(p)) children.set(p, []);
    children.get(p).push(links.entities[i]);
  }
  for (const list of children.values()) {
    list.sort((a, b) => {
      const x = links.row(a), y = links.row(b);
      return h.z[x] - h.z[y] || h.arrival[x] - h.arrival[y];
    });
  }
  const draw = [], levels = [], stack = children.get(0).map(id => [id, 0]).reverse();
  while (stack.length) {
    const [id, depth] = stack.pop();
    draw.push(id);
    (levels[depth] ??= []).push(id);
    const list = children.get(id);
    if (list) for (let i = list.length - 1; i >= 0; --i) stack.push([list[i], depth + 1]);
  }
  if (draw.length !== links.size) throw new Error('Hierarchy cycle');
  Object.assign(tree, { draw, levels, children, version: links.version });
  stats.reindexed = true;
}

export function transform({ world, tree, stats }, beforeNode) {
  const links = world.pool(Hierarchy), local = world.pool(Local), out = world.pool(Transform);
  if (!beforeNode && tree.poseLinks === links.version && tree.poseLocal === local.version &&
      tree.poseOut === out.version) return;
  const l = local.data, w = out.data;
  for (const level of tree.levels) for (const id of level) {
    const parent = links.data.parent[links.row(id)];
    beforeNode?.(id, parent);
    const r = local.row(id), i = out.row(id), p = out.row(parent);
    const parentRev = parent ? out.changed[p] : 0;
    if (w.localRev[i] === local.changed[r] && w.parentId[i] === parent &&
        w.parentRev[i] === parentRev) continue;
    const cos = Math.cos(l.angle[r] * radians), sin = Math.sin(l.angle[r] * radians);
    const kx = Math.tan(l.skewX[r] * radians), ky = Math.tan(l.skewY[r] * radians);
    const a = cos * l.sx[r] - sin * l.sy[r] * ky;
    const b = sin * l.sx[r] + cos * l.sy[r] * ky;
    const c = -sin * l.sy[r] + cos * l.sx[r] * kx;
    const d = cos * l.sy[r] + sin * l.sx[r] * kx;
    if (parent) {
      w.a[i] = w.a[p] * a + w.c[p] * b;
      w.b[i] = w.b[p] * a + w.d[p] * b;
      w.c[i] = w.a[p] * c + w.c[p] * d;
      w.d[i] = w.b[p] * c + w.d[p] * d;
      w.tx[i] = w.a[p] * l.x[r] + w.c[p] * l.y[r] + w.tx[p];
      w.ty[i] = w.b[p] * l.x[r] + w.d[p] * l.y[r] + w.ty[p];
    } else {
      w.a[i] = a; w.b[i] = b; w.c[i] = c; w.d[i] = d;
      w.tx[i] = l.x[r]; w.ty[i] = l.y[r];
    }
    w.localRev[i] = local.changed[r];
    w.parentId[i] = parent;
    w.parentRev[i] = parentRev;
    out.touch(i);
    ++stats.transforms;
  }
  tree.poseLinks = links.version;
  tree.poseLocal = local.version;
  tree.poseOut = out.version;
}

export function inherit({ world, tree, stats }) {
  const links = world.pool(Hierarchy), style = world.pool(Style), out = world.pool(Inherited);
  if (tree.styleLinks === links.version && tree.styleLocal === style.version &&
      tree.styleOut === out.version) return;
  const s = style.data, h = out.data;
  for (const level of tree.levels) for (const id of level) {
    const parent = links.data.parent[links.row(id)];
    const r = style.row(id), i = out.row(id), p = out.row(parent);
    const parentRev = parent ? out.changed[p] : 0;
    if (h.styleRev[i] === style.changed[r] && h.parentId[i] === parent &&
        h.parentRev[i] === parentRev) continue;
    h.active[i] = s.active[r] && (!parent || h.active[p]) ? 1 : 0;
    h.alpha[i] = (parent ? h.alpha[p] : 1) * s.opacity[r] / 255;
    h.mask[i] = s.group[r] ? (1 << s.group[r]) >>> 0 : parent ? h.mask[p] : 1;
    h.styleRev[i] = style.changed[r];
    h.parentId[i] = parent;
    h.parentRev[i] = parentRev;
    out.touch(i);
    ++stats.inherited;
  }
  tree.styleLinks = links.version;
  tree.styleLocal = style.version;
  tree.styleOut = out.version;
}

// One origin and two edge vectors describe a quad, including skew and reflection.
export function geometry({ world, tree, stats }) {
  const matrices = world.pool(Transform), rects = world.pool(Rect), quads = world.pool(Quad);
  if (tree.geometryMatrix === matrices.version && tree.geometryRect === rects.version &&
      tree.geometryOut === quads.version) return;
  const t = matrices.data, r = rects.data, q = quads.data;
  for (let i = 0; i < quads.size; ++i) {
    const id = quads.entities[i], m = matrices.row(id), k = rects.row(id);
    if (q.transformRev[i] === matrices.changed[m] && q.rectRev[i] === rects.changed[k]) continue;
    const ux = t.a[m] * r.width[k], uy = t.b[m] * r.width[k];
    const vx = t.c[m] * r.height[k], vy = t.d[m] * r.height[k];
    const x = t.tx[m] - r.ax[k] * ux - r.ay[k] * vx;
    const y = t.ty[m] - r.ax[k] * uy - r.ay[k] * vy;
    q.x[i] = x; q.y[i] = y;
    q.ux[i] = ux; q.uy[i] = uy; q.vx[i] = vx; q.vy[i] = vy;
    q.left[i] = x + Math.min(0, ux) + Math.min(0, vx);
    q.right[i] = x + Math.max(0, ux) + Math.max(0, vx);
    q.bottom[i] = y + Math.min(0, uy) + Math.min(0, vy);
    q.top[i] = y + Math.max(0, uy) + Math.max(0, vy);
    q.transformRev[i] = matrices.changed[m];
    q.rectRev[i] = rects.changed[k];
    quads.touch(i);
    ++stats.quads;
  }
  tree.geometryMatrix = matrices.version;
  tree.geometryRect = rects.version;
  tree.geometryOut = quads.version;
}

export function contains(q, i, x, y) {
  const px = x - q.x[i], py = y - q.y[i];
  const det = q.ux[i] * q.vy[i] - q.uy[i] * q.vx[i];
  if (!det) return false;
  const u = (px * q.vy[i] - py * q.vx[i]) / det;
  const v = (py * q.ux[i] - px * q.uy[i]) / det;
  return u >= 0 && u <= 1 && v >= 0 && v <= 1;
}
