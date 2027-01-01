import { importCreator, spriteFrames } from './creator.js';
import { Hierarchy } from './scene.js';

export function registerFrames(graph, entries, bundle = 'main') {
  for (const entry of entries) {
    const { meta, url, source } = entry;
    graph.register({ uuid: meta.uuid, bundle, kind: 'texture', key: url, source: source ?? url });
    for (const [uuid, frame] of spriteFrames([entry])) {
      graph.register({ uuid, bundle, kind: 'frame', texture: meta.uuid, value: frame });
    }
  }
}

const reserved = new Set(['__type__', '__proto__', 'constructor', 'prototype', 'node',
  '_parent', '_children', '_components', '_id']);

function override(records, changes = []) {
  if (!changes.length) return records;
  const copy = structuredClone(records);
  for (const { index, field, value } of changes) {
    const row = copy[index];
    if (!Number.isSafeInteger(index) || index <= 0 || !row || reserved.has(field) || !Object.hasOwn(row, field)) {
      throw new Error('Invalid Prefab override [' + index + '].' + field);
    }
    row[field] = structuredClone(value);
  }
  return copy;
}

function within(node, root) {
  if (!node?.alive || !root?.alive || node.engine !== root.engine) return false;
  const world = node.engine.world;
  for (let id = node.id; id; id = world.get(id, Hierarchy)?.parent) if (id === root.id) return true;
  return false;
}

export class SceneManager {
  current = null;
  #pending;
  #tickets = new WeakMap();
  #resident = new Map();
  #mail = [];
  #sequence = 0;
  #listeners = new Set();
  #closed = false;

  constructor(engine) { this.engine = engine; }

  preload(uuid, { signal } = {}) {
    const asset = this.engine.assets.get(uuid);
    if (!['scene', 'prefab'].includes(asset.kind)) throw new Error('Expected scene or prefab');
    const owner = asset.kind + ':' + uuid + '#' + (++this.#sequence);
    const lease = this.engine.assets.acquire(uuid, { owner, signal });
    const ticket = Object.freeze({ uuid, owner, ready: lease.ready,
      cancel: () => { if (this.#tickets.delete(ticket)) lease.release(); } });
    this.#tickets.set(ticket, lease);
    return ticket;
  }

  #build(ticket, kind, { parent, overrides, renderLabel } = {}) {
    const { engine } = this, graph = engine.assets;
    const lease = this.#tickets.get(ticket);
    if (lease?.state !== 'ready' || graph.get(ticket.uuid).kind !== kind) throw new Error('Invalid or unready ' + kind);
    this.#tickets.delete(ticket);
    const frames = new Map(), all = [];
    for (const [uuid, value] of lease.values) if (graph.get(uuid).kind === 'frame') frames.set(uuid, value);
    const build = (uuid, parentNode, changes) => {
      const def = graph.get(uuid);
      const records = override(lease.values.get(uuid), changes);
      const item = importCreator(engine, records, { frames, assets: lease.values, parent: parentNode,
        activate: false, path: def.path ?? uuid, renderLabel, instanceId: ticket.owner + '/' + all.length });
      all.push(item);
      for (const d of item.diagnostics) {
        if (d.message.includes('unresolved SpriteFrame')) throw new Error(d.path + '[' + d.index + '].' + d.field + ': ' + d.message);
      }
      item.prefabs = def.instances.map(spec => {
        const target = item.nodes.get(spec.parent);
        if (!target || graph.get(spec.prefab).kind !== 'prefab') throw new Error('Invalid nested Prefab ' + spec.prefab);
        return build(spec.prefab, target, spec.overrides);
      });
      return item;
    };
    try {
      const scene = build(ticket.uuid, parent, overrides);
      engine.lifecycle.batch(() => { for (const item of all) item.activate(); });
      engine.lifecycle.observe(scene.root, {}, { dispose: lease.release });
      for (const item of all) delete item.discard;
      return { ...scene, uuid: ticket.uuid, owner: ticket.owner };
    } catch (error) {
      for (let i = all.length - 1; i >= 0; --i) all[i].discard();
      lease.release();
      throw error;
    }
  }

  instantiate(ticket, options) { return this.#build(ticket, 'prefab', options); }

  activate(ticket, options) {
    // No old-scene state is retired until the entire new tree has resolved.
    const next = this.#build(ticket, 'scene', options);
    if (this.#pending !== ticket) this.#pending?.cancel();
    this.#pending = null;
    this.#retire(next);
    return next;
  }

  async load(uuid, options) {
    const ticket = this.preload(uuid, options);
    this.#pending?.cancel();
    this.#pending = ticket;
    try {
      await ticket.ready;
      if (ticket !== this.#pending || this.#closed) throw new DOMException('Superseded scene', 'AbortError');
      return this.activate(ticket, options);
    } catch (error) {
      ticket.cancel();
      throw error;
    } finally {
      if (this.#pending === ticket) this.#pending = null;
    }
  }

  persist(node) {
    if (!within(node, this.current?.root) || node.id === this.current.root.id) throw new Error('Invalid persistent node');
    this.#resident.set(node.id, node);
    return () => this.#resident.delete(node.id);
  }

  listen(target, type, handler, options) {
    if (!this.current) throw new Error('No active scene');
    target.addEventListener(type, handler, options);
    const off = () => {
      this.#listeners.delete(off);
      target.removeEventListener(type, handler, options);
    };
    this.#listeners.add(off);
    return off;
  }

  #retire(next) {
    const old = this.current;
    for (const off of this.#listeners) off();
    for (const [id, node] of this.#resident) {
      if (node.alive) node.setParent(next?.root ?? null);
      else this.#resident.delete(id);
    }
    this.current = next;
    if (old) {
      for (const type of ['contact', 'animation', 'audio']) this.engine.events.clear(type);
      this.engine.contacts.pairs.clear();
      this.engine.contacts.events.length = 0;
    }
    old?.root.destroy();
  }

  unload() {
    this.#pending?.cancel();
    this.#pending = null;
    this.#retire(null);
  }

  // A Promise may outlive either the scene or the entity that requested it.
  // Only Commit invokes the consumer, after the destruction queue is drained.
  async deliver(node, promise, apply) {
    const scene = this.current;
    if (!within(node, scene?.root)) throw new Error('Not in active scene');
    const message = { owner: scene.owner, id: node.id, sequence: ++this.#sequence, apply };
    try { message.value = await promise; }
    catch (error) { message.error = error; }
    if (!this.#closed) this.#mail.push(message);
  }

  commit() {
    const mail = this.#mail;
    this.#mail = [];
    const deliveries = [];
    for (const m of mail.sort((a, b) => a.sequence - b.sequence)) {
      const { owner, id, sequence } = m;
      const node = this.engine.world.has(id, Hierarchy) ? this.engine.ref(id) : null;
      let reason;
      if (this.current?.owner !== owner) reason = 'stale-scene';
      else if (!within(node, this.current.root)) reason = 'stale-entity';
      else if (Object.hasOwn(m, 'error')) reason = 'failed';
      else m.apply(node, m.value);
      deliveries.push({ owner, id, sequence, status: reason ? 'dropped' : 'executed', reason: reason ?? 'applied' });
    }
    if (deliveries.length) this.engine.syncPoints.push({ system: 'SceneDelivery', tick: this.engine.clock.tick, deliveries });
  }

  stats() {
    return { listeners: this.#listeners.size, persistent: [...this.#resident.keys()],
      pending: !!this.#pending, deliveries: this.#mail.length };
  }

  dispose() {
    this.#closed = true;
    this.#pending?.cancel();
    this.#pending = null;
    this.current = null;
    for (const off of this.#listeners) off();
    this.#resident.clear();
    this.#mail = [];
  }
}
