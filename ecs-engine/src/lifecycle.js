import { Hierarchy, Style } from './scene.js';

// One activation batch loads all eligible instances before enabling any of
// them. Independent attachments keep their own load/start state.
export class Lifecycle {
  #engine;
  #byNode = new Map();
  #ordered = [];
  #dirty = false;
  #pending = new Set();
  #depth = 0;
  #again = false;
  #syncing = false;
  destroying = new Set();

  constructor(engine) { this.#engine = engine; }

  get size() { return this.#entries().length; }

  observe(node, hooks, { order = 0, enabled = () => true, dispose } = {}) {
    if (node.engine !== this.#engine || !node.alive || this.destroying.has(node.id)) throw new Error('Invalid lifecycle node');
    if (!Number.isFinite(order)) throw new Error('Invalid execution order');
    const entry = { node, hooks, order, eligible: enabled, dispose, loaded: false,
      enabled: false, started: false, revision: 0, removed: false };
    if (!this.#byNode.has(node.id)) this.#byNode.set(node.id, new Set());
    this.#byNode.get(node.id).add(entry);
    this.#dirty = true;
    this.sync();
    return (destroy = false) => this.#remove(entry, destroy);
  }

  batch(attach) {
    ++this.#depth;
    try { attach(); }
    finally { --this.#depth; }
    this.sync();
  }

  #entries() {
    if (this.#dirty) {
      this.#ordered = Array.from(this.#byNode.values()).flatMap(entries => [...entries]).sort((a, b) => a.order - b.order);
      this.#dirty = false;
    }
    return this.#ordered;
  }

  active(id) {
    const { world } = this.#engine;
    const tree = world.pool(Hierarchy), style = world.pool(Style);
    for (let remaining = tree.size; id; --remaining) {
      if (remaining <= 0) throw new Error('Hierarchy cycle at ' + id);
      const row = tree.row(id);
      if (row < 0 || this.destroying.has(id) || this.#pending.has(id) || !style.data.active[style.row(id)]) return false;
      id = tree.data.parent[row];
    }
    return true;
  }

  #disable(entry) {
    if (!entry.enabled) return;
    entry.enabled = false;
    ++entry.revision;
    entry.hooks.onDisable?.(entry.node);
  }

  sync() {
    if (this.#depth) return;
    if (this.#syncing) { this.#again = true; return; }
    this.#syncing = true;
    try {
      do {
        this.#again = false;
        const entries = this.#entries();
        for (const entry of entries) {
          if (entry.removed) continue;
          const active = this.active(entry.node.id);
          if (!active || !entry.eligible()) this.#disable(entry);
          if (active && !entry.loaded) {
            entry.loaded = true;
            entry.hooks.onLoad?.(entry.node);
          }
        }
        for (const entry of entries) {
          if (entry.removed || !entry.loaded || entry.enabled || !entry.eligible() || !this.active(entry.node.id)) continue;
          entry.enabled = true;
          entry.hooks.onEnable?.(entry.node);
        }
      } while (this.#again);
    } finally { this.#syncing = false; }
  }

  requestDestroy(id) {
    if (this.destroying.has(id)) return;
    this.#pending.add(id);
    this.sync();
  }

  #remove(entry, destroy, rollback = false) {
    if (entry.removed) return;
    entry.removed = true;
    const group = this.#byNode.get(entry.node.id);
    group.delete(entry);
    if (!group.size) this.#byNode.delete(entry.node.id);
    this.#dirty = true;
    try {
      if (!rollback) this.#disable(entry);
      if (!rollback && destroy && entry.loaded) entry.hooks.onDestroy?.(entry.node);
    } finally { entry.dispose?.(); }
  }

  destroy(id, rollback = false) {
    this.#pending.delete(id);
    const failures = [];
    for (const entry of this.#byNode.get(id) ?? []) {
      try { this.#remove(entry, true, rollback); }
      catch (error) { failures.push(error); }
    }
    if (failures.length) throw new AggregateError(failures, failures[0].message);
  }

  #start() {
    for (const entry of this.#entries()) {
      if (entry.enabled && !entry.started) {
        entry.started = true;
        entry.hooks.start?.(entry.node);
      }
    }
  }

  update() {
    const e = this.#engine;
    this.sync();
    e.onBeforeUpdate?.(e, e.dt);
    this.#start();
    if (this.#entries().some(entry => entry.enabled && !entry.started)) this.#start();
    const active = this.#entries().filter(entry => entry.enabled && entry.started);
    const revisions = active.map(entry => entry.revision);
    e.onUpdate?.(e, e.dt);
    for (const hook of ['update', 'lateUpdate']) {
      for (let i = 0; i < active.length; ++i) {
        const entry = active[i];
        if (entry.enabled && entry.revision === revisions[i]) entry.hooks[hook]?.(entry.node, e.dt);
      }
    }
    e.onLateUpdate?.(e, e.dt);
    this.#start();
    e.onAfterUpdate?.(e, e.dt);
  }

  clear() {
    this.#byNode.clear();
    this.#ordered = [];
    this.#pending.clear();
  }
}
