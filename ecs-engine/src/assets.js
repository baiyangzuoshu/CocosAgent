import { component } from './ecs.js';

export const Texture = component('Texture', {
  key: '', source: null, pixels: null, gpu: null, state: '', refs: 0, error: null
}, { serialize: false });

function decodeImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Could not decode ' + url));
    image.src = url;
  });
}

// Promises never mutate ECS storage. Delivery is checked against the full
// generation-bearing handle at the next frame boundary.
export class Textures {
  #keys = new Map();
  #unused = new Set();
  #inflight = new Map();
  #mail = [];
  #disposed = false;

  constructor(world, device, decode = decodeImage) {
    this.world = world;
    this.device = device;
    this.decode = decode;
  }

  find(key) { return this.#keys.get(key); }

  request(key, source = key) {
    if (this.#disposed) throw new Error('Disposed texture store');
    if (typeof key !== 'string') throw new TypeError('Expected a string texture key');
    if (this.#keys.has(key)) return this.#keys.get(key);
    if (typeof source === 'function') source = source();
    const id = this.world.create();
    const remote = typeof source === 'string';
    this.world.set(id, Texture, { key, source, state: remote ? 'requested' : 'decoded',
      pixels: remote ? null : source });
    this.#keys.set(key, id);
    return id;
  }

  retain(id) {
    const t = this.world.pool(Texture), i = t.row(id);
    if (i < 0) throw new Error('Unknown texture ' + id);
    this.#unused.delete(id);
    ++t.data.refs[i];
    t.touch(i);
  }

  release(id) {
    const t = this.world.pool(Texture), i = t.row(id);
    if (i < 0 || !t.data.refs[i]) throw new Error('Invalid texture reference');
    if (--t.data.refs[i] === 0) this.#unused.add(id);
    t.touch(i);
  }

  // A replacement can reuse the same texture between release and collection.
  collect() {
    for (const id of this.#unused) this.drop(id);
  }

  drop(id) {
    const value = this.world.get(id, Texture);
    if (!value) return;
    if (value.refs && !this.#disposed) throw new Error('Texture still referenced');
    if (value.gpu) this.device.destroyTexture(value.gpu);
    this.#keys.delete(value.key);
    this.#unused.delete(id);
    this.#inflight.delete(id);
    this.world.destroy(id);
  }

  start(only) {
    const t = this.world.pool(Texture);
    for (let i = 0; i < t.size; ++i) {
      if (t.data.state[i] !== 'requested' || (only && t.entities[i] !== only)) continue;
      const id = t.entities[i], url = t.data.source[i];
      this.world.set(id, Texture, { state: 'loading' });
      const deliver = result => {
        if (this.#disposed) return;
        this.#inflight.delete(id);
        this.#mail.push({ id, result });
      };
      const job = Promise.resolve().then(() => this.decode(url)).then(
        pixels => deliver({ pixels, state: 'decoded' }),
        error => deliver({ error, state: 'failed' })
      );
      this.#inflight.set(id, job);
    }
  }

  upload(stats, acceptMail = true, only) {
    const deliveries = [];
    const mail = !acceptMail ? [] : only ? this.#mail.filter(m => m.id === only) : this.#mail;
    if (acceptMail) this.#mail = only ? this.#mail.filter(m => m.id !== only) : [];
    // Promise completion order must not reorder results visible in one step.
    for (const { id, result } of mail.sort((a, b) => a.id - b.id)) {
      const texture = this.world.get(id, Texture);
      if (texture?.state === 'loading') {
        this.world.set(id, Texture, result);
        deliveries.push({ id, status: 'executed', reason: result.state });
      } else deliveries.push({ id, status: 'dropped', reason: 'stale-request' });
    }
    const t = this.world.pool(Texture);
    for (let i = 0; i < t.size; ++i) {
      if (t.data.state[i] !== 'decoded' || (only && t.entities[i] !== only)) continue;
      const id = t.entities[i];
      try {
        const gpu = this.device.createTexture(t.data.pixels[i]);
        this.world.set(id, Texture, { gpu, state: 'ready' });
        ++stats.textures;
      } catch (error) {
        this.world.set(id, Texture, { error, state: 'failed' });
      }
    }
    return deliveries;
  }

  async prepare(id) {
    this.world.assert(id, Texture);
    this.start(id);
    await this.#inflight.get(id);
    this.world.assert(id, Texture);
    this.upload({ textures: 0 }, true, id);
    const texture = this.world.get(id, Texture);
    if (texture.state !== 'ready') throw texture.error ?? new Error('Texture unavailable ' + id);
    return id;
  }

  describe(id) {
    const t = this.world.get(id, Texture);
    if (!t) return null;
    return { key: t.key, state: t.state, refs: t.refs, decoding: this.#inflight.has(id),
      awaitingDelivery: this.#mail.some(row => row.id === id), gpu: !!t.gpu,
      rgbaBytes: t.gpu ? (t.pixels?.width ?? 0) * (t.pixels?.height ?? 0) * 4 : 0 };
  }

  async ready() {
    this.start();
    await Promise.all(this.#inflight.values());
    this.upload({ textures: 0 });
    const t = this.world.pool(Texture);
    for (let i = 0; i < t.size; ++i) {
      if (t.data.state[i] === 'failed') throw t.data.error[i];
    }
  }

  restore() {
    const t = this.world.pool(Texture);
    for (let i = 0; i < t.size; ++i) {
      if (t.data.state[i] === 'ready') this.world.set(t.entities[i], Texture, { gpu: null, state: 'decoded' });
    }
  }

  dispose() {
    this.#disposed = true;
    for (const id of this.#keys.values()) this.drop(id);
    this.#mail.length = 0;
  }
}
