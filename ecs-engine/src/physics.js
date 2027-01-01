import { component } from './ecs.js';
import { Local, Transform, Inherited, transform } from './scene.js';

export const Body = component('Body', { type: 'dynamic', mass: 1, gravityScale: 1,
  vx: 0, vy: 0, angularVelocity: 0, restitution: 0 });

// Default backend uses world units, seconds and degrees. Kinematic and
// static inputs are sampled from the hierarchy before this method runs.
export class ImpulseBackend {
  step(bodies, dt, gravity) {
    for (const b of bodies) {
      if (!b.invMass) continue;
      b.vx += gravity.x * dt * b.gravityScale;
      b.vy += gravity.y * dt * b.gravityScale;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.angle += b.angularVelocity * dt;
    }
  }

  resolve(a, b, { x, y, depth }) {
    const ia = a?.invMass ?? 0, ib = b?.invMass ?? 0;
    const relative = ((b?.vx ?? 0) - (a?.vx ?? 0)) * x + ((b?.vy ?? 0) - (a?.vy ?? 0)) * y;
    const bounce = Math.max(a?.restitution ?? 0, b?.restitution ?? 0);
    const impulse = -Math.min(relative, 0) * (1 + bounce) / (ia + ib);
    const correction = depth / (ia + ib);
    for (const [body, weight] of [[a, -ia], [b, ib]]) {
      if (!weight) continue;
      body.x += x * correction * weight;
      body.y += y * correction * weight;
      body.vx += x * impulse * weight;
      body.vy += y * impulse * weight;
    }
  }
}

export class Physics {
  #bodies = new Map();
  #matrix = new Uint32Array(32).fill(0xffffffff);
  gravity = { x: 0, y: -980 };
  backend = new ImpulseBackend();

  get size() { return this.#bodies.size; }
  get(id) { const b = this.#bodies.get(id); return b ? { ...b } : undefined; }
  forget(id) {
    if (this.#bodies.delete(id)) this.backend.remove?.(id);
  }

  setCollision(groupA, groupB, enabled) {
    if (![groupA, groupB].every(i => Number.isInteger(i) && i >= 0 && i < 32)) throw new RangeError('Invalid group');
    for (const [a, b] of [[groupA, groupB], [groupB, groupA]]) {
      if (enabled) this.#matrix[a] |= 1 << b;
      else this.#matrix[a] &= ~(1 << b);
    }
  }

  allows(a, b) { return !!(this.#matrix[a] & (1 << b)); }

  integrate(e) {
    const { world, dt } = e;
    for (const id of this.#bodies.keys()) {
      if (!world.has(id, Body) || !world.get(id, Inherited)?.active) this.forget(id);
    }
    if (!world.pool(Body).size) return;
    for (const id of world.query(Body, Transform, Inherited)) {
      if (!world.get(id, Inherited).active) continue;
      const spec = world.get(id, Body), pose = world.get(id, Transform);
      const previous = this.#bodies.get(id);
      const dynamic = spec.type === 'dynamic';
      const target = { x: pose.tx, y: pose.ty, angle: Math.atan2(pose.b, pose.a) * 180 / Math.PI };
      const sample = dynamic && previous?.type === 'dynamic' ? previous : target;
      const b = { ...spec, id, x: sample.x, y: sample.y, angle: sample.angle, invMass: dynamic ? 1 / spec.mass : 0 };
      if (!dynamic) {
        b.vx = previous && dt && spec.type === 'kinematic' ? (target.x - previous.x) / dt : 0;
        b.vy = previous && dt && spec.type === 'kinematic' ? (target.y - previous.y) / dt : 0;
      }
      this.#bodies.set(id, b);
    }
    this.backend.step(this.#bodies.values(), dt, this.gravity);
    this.write(e);
  }

  resolve(a, b, contact) {
    if (a.sensor || b.sensor) return false;
    const first = this.#bodies.get(a.id), second = this.#bodies.get(b.id);
    if (!first?.invMass && !second?.invMass) return false;
    this.backend.resolve(first, second, contact(a, b));
    return true;
  }

  write(engine) {
    const { world } = engine;
    // Parents must have their final world poses before converting a child's
    // world position and direction to local coordinates.
    transform(engine, (id, parent) => {
      const b = this.#bodies.get(id);
      if (!b?.invMass) return;
      let x = b.x, y = b.y, angle = b.angle;
      if (parent) {
        const t = world.get(parent, Transform), dx = x - t.tx, dy = y - t.ty;
        const det = t.a * t.d - t.b * t.c;
        if (Math.abs(det) < 1e-10) throw new Error('Singular physics parent ' + parent);
        x = (t.d * dx - t.c * dy) / det;
        y = (t.a * dy - t.b * dx) / det;
        const rad = b.angle * Math.PI / 180, u = Math.cos(rad), v = Math.sin(rad);
        angle = Math.atan2((t.a * v - t.b * u) / det, (t.d * u - t.c * v) / det) * 180 / Math.PI;
      }
      const { sx, sy, skewY } = world.get(id, Local);
      angle -= Math.atan2(sy * Math.tan(skewY * Math.PI / 180), sx) * 180 / Math.PI;
      world.set(id, Local, { x, y, angle });
      world.set(id, Body, { vx: b.vx, vy: b.vy });
    });
  }

  dispose() {
    for (const id of this.#bodies.keys()) this.forget(id);
    this.backend.dispose?.();
  }
}
