import { Texture } from './assets.js';
import { Sprite } from './scene.js';

const aborted = () => new DOMException('Asset request cancelled', 'AbortError');

// Definitions are project data. An entry exists only while a caller owns the
// asset or one of its transitive dependencies. Each caller has a separate lease.
export class AssetGraph {
  #definitions = new Map();
  #paths = new Map();
  #cache = new Map();
  #leases = new Set();
  #jobs = new Set();
  #next = 0;
  #closed = false;

  constructor(engine) { this.engine = engine; }

  register(def) {
    const { uuid, path, bundle = 'main', kind = 'data', depends = [], instances = [] } = def;
    if (!uuid || typeof uuid !== 'string' || this.#definitions.has(uuid)) throw new Error('Invalid or duplicate asset ' + uuid);
    const key = JSON.stringify([bundle, path]);
    if (path && this.#paths.has(key)) throw new Error('Duplicate bundle path ' + key);
    const deps = new Set([...depends, ...instances.map(item => item.prefab)]);
    if (kind === 'frame') deps.add(def.texture);
    this.#definitions.set(uuid, Object.freeze({ ...def, bundle, kind, instances,
      depends: Object.freeze([...deps]) }));
    if (path) this.#paths.set(key, uuid);
    return this;
  }

  get(uuid) {
    const def = this.#definitions.get(uuid);
    if (!def) throw new Error('Missing asset ' + uuid);
    return def;
  }

  bundle(name) {
    const resolve = path => {
      const uuid = this.#paths.get(JSON.stringify([name, path]));
      if (!uuid) throw new Error('Unknown bundle path ' + name + '/' + path);
      return uuid;
    };
    return { resolve, load: (path, options) => this.acquire(resolve(path), options) };
  }

  dependencies(uuid) {
    const order = new Set(), stack = [];
    const visit = id => {
      if (order.has(id)) return;
      if (stack.includes(id)) throw new Error('Asset dependency cycle ' + [...stack, id].join(' -> '));
      stack.push(id);
      for (const child of this.get(id).depends) visit(child);
      stack.pop();
      order.add(id);
    };
    visit(uuid);
    return [...order];
  }

  #entry(uuid) {
    if (this.#cache.has(uuid)) return this.#cache.get(uuid);
    const def = this.get(uuid), controller = new AbortController();
    const entry = { uuid, def, controller, owners: new Set(), state: 'loading' };
    this.#cache.set(uuid, entry);
    const jobs = def.depends.map(id => this.#cache.get(id).job);
    entry.job = Promise.all(jobs).then(async values => {
      const { signal } = controller;
      signal.throwIfAborted();
      const dependencies = new Map(def.depends.map((id, i) => [id, values[i]]));
      let value = def.load ? await def.load({ signal, uuid, dependencies }) : def.value;
      if (signal.aborted) {
        def.release?.(value);
        throw aborted();
      }
      if (def.kind === 'texture') {
        const { textures } = this.engine;
        const key = def.key ?? 'asset:' + uuid;
        entry.texture = textures.request(key, value ?? def.source ?? key);
        textures.retain(entry.texture);
        value = await textures.prepare(entry.texture);
      } else if (def.kind === 'frame') {
        const id = dependencies.get(def.texture);
        const t = this.engine.world.get(id, Texture);
        if (!t) throw new Error('Invalid frame texture ' + uuid);
        value = { ...value, url: t.key };
      }
      signal.throwIfAborted();
      entry.value = value;
      entry.state = 'ready';
      return value;
    });
    this.#jobs.add(entry.job);
    const done = () => this.#jobs.delete(entry.job);
    entry.job.then(done, done);
    return entry;
  }

  #free(entry) {
    this.#cache.delete(entry.uuid);
    if (entry.state === 'loading') entry.controller.abort();
    const id = entry.texture;
    if (id && this.engine.world.alive(id)) {
      const { textures, world } = this.engine;
      textures.release(id);
      const t = world.get(id, Texture);
      if (!t.refs && t.state !== 'ready') textures.drop(id);
    }
    if (entry.state === 'ready') entry.def.release?.(entry.value);
  }

  acquire(uuid, { owner, signal } = {}) {
    if (this.#closed) throw new Error('Disposed asset graph');
    signal?.throwIfAborted();
    const order = this.dependencies(uuid);
    const entries = order.map(id => this.#entry(id));
    const token = ++this.#next;
    const lease = { uuid, token, owner: owner ?? 'request-' + token, state: 'loading', values: new Map() };
    let cancel;
    const cancellation = new Promise((_, reject) => { cancel = reject; });
    const release = () => {
      if (!this.#leases.delete(lease)) return;
      signal?.removeEventListener('abort', release);
      if (lease.state === 'loading') cancel(aborted());
      lease.state = 'released';
      lease.values.clear();
      for (let i = entries.length - 1; i >= 0; --i) {
        const entry = entries[i];
        entry.owners.delete(lease);
        if (!entry.owners.size) this.#free(entry);
      }
    };
    this.#leases.add(lease);
    for (const entry of entries) entry.owners.add(lease);
    signal?.addEventListener('abort', release, { once: true });
    lease.release = release;
    lease.ready = Promise.race([Promise.all(entries.map(e => e.job)), cancellation]).then(values => {
      if (lease.state === 'released') throw aborted();
      signal?.removeEventListener('abort', release);
      lease.state = 'ready';
      order.forEach((id, i) => lease.values.set(id, values[i]));
      return lease.values.get(uuid);
    }).catch(error => {
      release();
      throw error;
    });
    return lease;
  }

  describe(uuid) {
    const entry = this.#cache.get(uuid), def = this.get(uuid);
    return { uuid, bundle: def.bundle, path: def.path, kind: def.kind, depends: [...def.depends],
      state: entry?.state ?? 'unloaded', owners: [...(entry?.owners ?? [])].map(l => l.owner),
      texture: entry?.texture };
  }

  explainTexture(id) {
    const { world, frame, textures } = this.engine;
    const texture = textures.describe(id);
    if (!texture) return null;
    const instances = [], requests = [], batches = [];
    for (const node of world.query(Sprite)) {
      if (world.get(node, Sprite).texture === id) instances.push(world.persistentId(node) ?? node);
    }
    for (const entry of this.#cache.values()) {
      if (entry.texture === id) requests.push(this.describe(entry.uuid));
    }
    for (const view of frame.views) {
      for (const batch of view.batches) {
        if (batch.textures.has(id)) batches.push({ camera: view.id, first: batch.first, count: batch.count });
      }
    }
    return { ...texture, instances, requests, batches };
  }

  stats() {
    return { loaded: this.#cache.size, owners: this.#leases.size, jobs: this.#jobs.size };
  }

  async drain() { while (this.#jobs.size) await Promise.allSettled(this.#jobs); }

  dispose() {
    this.#closed = true;
    for (const lease of this.#leases) lease.release();
    this.#definitions.clear();
    this.#paths.clear();
  }
}
