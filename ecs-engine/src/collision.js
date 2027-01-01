import { component } from './ecs.js';
import { Inherited, Transform } from './scene.js';

// Colliders are independent of sprites and camera visibility. The first
// shape is columnar. Extra shapes have a local index on the same entity.
export const ExtraColliders = component('ExtraColliders', { items: null }, { serialize: false });
export const Collider = component('Collider', {
  shape: 'circle', radius: 1, width: 1, height: 1, offsetX: 0, offsetY: 0,
  layer: 1, mask: 0xffffffff, tag: 0, sensor: 0, group: 0
});

export class Contacts {
  pairs = new Map();
  events = [];
  proxies = [];
}

function project(body, t, i, c, j) {
  body.x = t.tx[i] + t.a[i] * c.offsetX[j] + t.c[i] * c.offsetY[j];
  body.y = t.ty[i] + t.b[i] * c.offsetX[j] + t.d[i] * c.offsetY[j];
  body.layer = c.layer[j];
  body.mask = c.mask[j];
  body.tag = c.tag[j];
  body.sensor = c.sensor[j];
  body.group = c.group[j];
  body.circle = c.shape[j] === 'circle';
  let rx, ry;
  if (body.circle) {
    // Creator 2.4 transforms a radius along the local X axis.
    body.r = c.radius[j] * Math.hypot(t.a[i], t.b[i]);
    if (!(body.r > 0)) return false;
    rx = ry = body.r;
  } else {
    body.ux = t.a[i] * c.width[j] / 2;
    body.uy = t.b[i] * c.width[j] / 2;
    body.vx = t.c[i] * c.height[j] / 2;
    body.vy = t.d[i] * c.height[j] / 2;
    if (Math.abs(body.ux * body.vy - body.uy * body.vx) < 1e-10) return false;
    rx = Math.abs(body.ux) + Math.abs(body.vx);
    ry = Math.abs(body.uy) + Math.abs(body.vy);
  }
  body.left = body.x - rx; body.right = body.x + rx;
  body.bottom = body.y - ry; body.top = body.y + ry;
  return true;
}

function radius(body, x, y) {
  return body.circle ? body.r * Math.hypot(x, y) :
    Math.abs(x * body.ux + y * body.uy) + Math.abs(x * body.vx + y * body.vy);
}

function separated(a, b, x, y) {
  return Math.abs((a.x - b.x) * x + (a.y - b.y) * y) > radius(a, x, y) + radius(b, x, y);
}

// Separating-axis test, including the corner-to-center axis for circle vs box.
function intersects(a, b) {
  if (a.circle && b.circle) return Math.hypot(a.x - b.x, a.y - b.y) <= a.r + b.r;
  if (a.circle) return intersects(b, a);
  if (separated(a, b, -a.uy, a.ux) || separated(a, b, -a.vy, a.vx)) return false;
  if (!b.circle) return !separated(a, b, -b.uy, b.ux) && !separated(a, b, -b.vy, b.vx);
  for (let u = -1; u <= 1; u += 2) for (let v = -1; v <= 1; v += 2) {
    const x = a.x + u * a.ux + v * a.vx - b.x;
    const y = a.y + u * a.uy + v * a.vy - b.y;
    if (separated(a, b, x, y)) return false;
  }
  return true;
}

function contact(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  let best = { x: 1, y: 0, depth: Infinity };
  function axis(x, y) {
    const length = Math.hypot(x, y);
    if (length < 1e-10) return;
    x /= length; y /= length;
    const projection = dx * x + dy * y;
    const depth = radius(a, x, y) + radius(b, x, y) - Math.abs(projection);
    if (depth < best.depth) best = { x: projection < 0 ? -x : x, y: projection < 0 ? -y : y, depth: Math.max(0, depth) };
  }
  if (a.circle && b.circle) axis(dx || (!dy ? 1 : 0), dy);
  for (const body of [a, b]) if (!body.circle) {
    axis(-body.uy, body.ux);
    axis(-body.vy, body.vx);
    const other = body === a ? b : a;
    if (other.circle) for (const u of [-1, 1]) for (const v of [-1, 1]) {
      axis(body.x + u * body.ux + v * body.vx - other.x, body.y + u * body.uy + v * body.vy - other.y);
    }
  }
  return best;
}

export function detectContacts(engine) {
  const { world, contacts, physics } = engine;
  let response = false;
  const colliders = world.pool(Collider), matrices = world.pool(Transform), state = world.pool(Inherited);
  const bodies = contacts.proxies;
  let count = 0;
  world.forEach([Collider, Transform, Inherited], id => {
    if (!state.data.active[state.row(id)]) return;
    const extra = world.get(id, ExtraColliders)?.items;
    for (let shape = 0; shape <= (extra?.length ?? 0); ++shape) {
      const proxy = bodies[count] ??= {};
      proxy.id = id;
      proxy.shape = shape;
      const fields = shape ? extra[shape - 1] : colliders.data;
      if (project(proxy, matrices.data, matrices.row(id), fields, shape ? 0 : colliders.row(id))) ++count;
    }
  });
  bodies.length = count;
  bodies.sort((a, b) => a.left - b.left || a.id - b.id || a.shape - b.shape);
  const next = new Map();
  contacts.events.length = 0;
  for (let i = 0; i < count; ++i) {
    const a = bodies[i];
    for (let j = i + 1; j < count && bodies[j].left <= a.right; ++j) {
      const b = bodies[j];
      if (a.id === b.id || !physics.allows(a.group, b.group)) continue;
      if (a.top < b.bottom || b.top < a.bottom || !(a.layer & b.mask) || !(b.layer & a.mask)) continue;
      if (!intersects(a, b)) continue;
      const first = a.id < b.id ? a : b, second = first === a ? b : a;
      const key = first.id + ':' + first.shape + '/' + second.id + ':' + second.shape;
      const pair = { a: first.id, b: second.id, tagA: first.tag, tagB: second.tag,
        shapeA: first.shape, shapeB: second.shape, sensor: !!(first.sensor || second.sensor) };
      if (physics.resolve(first, second, contact)) response = true;
      contacts.events.push({ type: contacts.pairs.has(key) ? 'stay' : 'enter', ...pair });
      next.set(key, pair);
    }
  }
  for (const [key, pair] of contacts.pairs) {
    if (!next.has(key)) contacts.events.push({ type: 'exit', ...pair });
  }
  contacts.pairs = next;
  if (response) physics.write(engine);
}
