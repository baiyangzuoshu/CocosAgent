import { STRIDE, slot, Pool, ChangeReader, QueryCache, bySize, matches, isComponent } from './storage.js';
import { CommandBuffer } from './commands.js';
export { Pool, component, ChangeReader } from './storage.js';

// An epoch belongs to exactly one world. A new epoch is needed only when a
// slot would otherwise be reused in its current epoch. Never wrap a handle.
let nextEpoch = 1;
function reserveEpoch() {
  if (nextEpoch >= 2 ** 29) throw new RangeError('Entity epoch capacity reached');
  return nextEpoch++;
}

export class World {
  #epoch = reserveEpoch();
  #worldId = this.#epoch;
  #handles = [0];
  #free = [];
  #types = new Map();
  #pools = new Map();
  #persistent = new Map();
  #byName = new Map();
  #cache;
  #pending = [];
  #recording = false;
  #locks = 0;
  resources = new Map();

  constructor({ cacheQueries = true, sceneCommands } = {}) {
    this.#cache = cacheQueries ? new QueryCache() : null;
    this.commands = new CommandBuffer(this, sceneCommands, () => {
      this.#checkStructural();
      if (this.#recording) throw new Error('Recursive deferred callback');
    });
  }

  get id() { return this.#worldId; }

  #fail(message, entity, type, field, ErrorType = Error) {
    const component = type?.id;
    const location = ['world=' + this.id];
    if (entity !== undefined) location.push('entity=' + entity);
    if (component) location.push('component=' + component);
    if (field) location.push('field=' + field);
    throw Object.assign(new ErrorType(message + ' [' + location.join(' ') + ']'),
      { worldId: this.id, entity, component, field });
  }

  #checkStructural(entity, type) {
    if (this.#locks) this.#fail('Structural change during iteration. Use world.defer().', entity, type);
  }

  register(...types) {
    for (const type of types) {
      if (!isComponent(type)) this.#fail('Expected a component definition');
      const registered = this.#types.get(type.id);
      if (registered && registered !== type) this.#fail('Duplicate component id ' + type.id, undefined, type);
      this.#types.set(type.id, type);
    }
    return this;
  }

  type(id) { return this.#types.get(id); }

  create(persistentId) {
    if (this.#recording) return this.commands.create(persistentId);
    this.#checkStructural();
    if (persistentId !== undefined) this.#checkName(persistentId);
    const s = this.#free.at(-1) ?? this.#handles.length;
    if (s >= STRIDE) this.#fail('Entity slot capacity reached');
    if (this.#free.length) {
      if (-this.#handles[s] >= this.#epoch * STRIDE) this.#epoch = reserveEpoch();
      this.#free.pop();
    }
    const id = this.#epoch * STRIDE + s;
    this.#handles[s] = id;
    if (persistentId !== undefined) this.identify(id, persistentId);
    return id;
  }

  #checkName(name) {
    if (typeof name !== 'string' || !name.trim()) this.#fail('Expected a non-empty persistent ID');
    if (this.#byName.has(name)) this.#fail('Duplicate persistent ID ' + name, this.#byName.get(name));
  }

  identify(id, name) {
    this.assert(id);
    if (this.#persistent.has(id)) this.#fail('Entity already has a persistent ID', id);
    this.#checkName(name);
    this.#persistent.set(id, name);
    this.#byName.set(name, id);
  }

  persistentId(id) { return this.#persistent.get(id); }
  resolve(persistentId) { return this.#byName.get(persistentId); }

  alive(id) {
    return Number.isSafeInteger(id) && id > 0 && this.#handles[slot(id)] === id;
  }

  assert(id, type) {
    if (!this.alive(id)) this.#fail('Stale entity or foreign World handle', id, type);
  }

  destroy(id) {
    if (this.#recording) {
      // Immediate deactivation and its callbacks are not deferred writes.
      this.#recording = false;
      try { return this.commands.destroy(id); }
      finally { this.#recording = true; }
    }
    this.#checkStructural(id);
    this.assert(id);
    for (const pool of this.#pools.values()) pool.erase(id);
    if (this.#persistent.has(id)) {
      this.#byName.delete(this.#persistent.get(id));
      this.#persistent.delete(id);
    }
    this.#handles[slot(id)] = -id;
    this.#free.push(slot(id));
  }

  pool(type) {
    let pool = this.#pools.get(type);
    if (!pool) {
      this.register(type);
      pool = new Pool(type);
      this.#pools.set(type, pool);
    }
    return pool;
  }

  has(id, type) {
    return this.pool(type).row(id) !== -1;
  }

  // Validate the entire patch before modifying membership or any field.
  // Initial values form part of insertion. Later writes count once per row.
  set(id, type, values = {}) {
    if (this.#recording) {
      this.commands.set(id, type, values);
      return id;
    }
    // Snapshot getters once. The values applied below must be the ones validated.
    const entries = Object.entries(values);
    this.assert(id, type);
    const pool = this.pool(type);
    for (const [key, value] of entries) {
      const field = type.fields[key];
      if (!field) this.#fail('Unknown field ' + key, id, type, key);
      if (field.type === 'entity') {
        if (value !== 0 && !this.alive(value)) {
          this.#fail('Stale or foreign entity reference ' + value, id, type, key);
        }
      } else if (field.type === 'number') {
        if (!Number.isFinite(value)) this.#fail('Value must be finite', id, type, key, TypeError);
      } else if (field.type !== 'opaque' && typeof value !== field.type) {
        this.#fail('Expected ' + field.type, id, type, key, TypeError);
      }
    }
    let i = pool.row(id);
    const insert = i < 0;
    if (insert) {
      this.#checkStructural(id, type);
      i = pool.insert(id);
    }
    let dirty = false;
    for (const [key, value] of entries) {
      const col = pool.data[key];
      if (col[i] !== value) {
        col[i] = value;
        dirty = true;
      }
    }
    if (dirty && !insert) pool.touch(i);
    return id;
  }

  get(id, type) {
    const pool = this.pool(type);
    const i = pool.row(id);
    if (i < 0) return undefined;
    const snapshot = {};
    for (const key of pool.keys) snapshot[key] = pool.data[key][i];
    return snapshot;
  }

  // Project one component into durable values. A dangling reference must
  // never silently turn into a relation to a newly recycled slot.
  serialize(id, type) {
    this.assert(id, type);
    const pool = this.pool(type), i = pool.row(id);
    if (i < 0 || !type.serialize) return undefined;
    const entity = this.persistentId(id);
    if (!entity) this.#fail('Missing persistent ID', id, type);
    const fields = {};
    for (const key of pool.keys) {
      const policy = type.fields[key].serialize;
      if (policy === 'skip') continue;
      const value = pool.data[key][i];
      if (policy === 'persistentId') {
        if (value && !this.#persistent.has(value)) this.#fail('Unresolved persistent reference ' + value, id, type, key);
        fields[key] = value ? this.#persistent.get(value) : null;
      } else fields[key] = value;
    }
    return { entity, type: type.id, fields };
  }

  remove(id, type) {
    if (this.#recording) return this.commands.remove(id, type);
    this.#checkStructural(id, type);
    this.assert(id, type);
    this.pool(type).erase(id);
  }

  watch(type) { return new ChangeReader(this.pool(type)); }

  storageStats() {
    let poolBytes = 0;
    for (const pool of this.#pools.values()) poolBytes += pool.byteLength;
    return { poolBytes, cache: this.#cache?.stats() ?? null };
  }

  #select(types) {
    if (!types.length) this.#fail('Query requires a component');
    const pools = types.map(t => this.pool(t));
    if (pools.length === 1) return pools[0];
    if (this.#cache) return this.#cache.resolve(pools);
    const { entities, size } = pools.sort(bySize)[0];
    return { entities, size, filter: pools };
  }

  *query(...types) {
    const { entities, size, filter } = this.#select(types);
    ++this.#locks;
    try {
      for (let i = 0; i < size; i++) {
        const id = entities[i];
        if (!filter || matches(filter, id)) yield id;
      }
    } finally {
      --this.#locks;
    }
  }

  // Synchronous bulk traversal avoids an iterator result per matched entity.
  forEach(types, visit) {
    if (!Array.isArray(types) || typeof visit !== 'function') throw new TypeError('Expected component list and visitor');
    const { entities, size, filter } = this.#select(types);
    ++this.#locks;
    try {
      for (let i = 0; i < size; i++) {
        const id = entities[i];
        if (!filter || matches(filter, id)) visit(id);
      }
    } finally {
      --this.#locks;
    }
  }

  // Compatibility for write-only deferred callbacks. New callers can enqueue
  // directly, making the intended changes inspectable even before the barrier.
  defer(fn) {
    if (typeof fn !== 'function') throw new TypeError('Expected a deferred callback');
    this.#pending.push(fn);
  }

  flush() {
    this.#checkStructural();
    if (this.#recording) throw new Error('Recursive deferred callback');
    const callbacks = this.#pending;
    this.#pending = [];
    this.#recording = true;
    try {
      for (const fn of callbacks) fn(this);
    } finally {
      this.#recording = false;
    }
    return this.commands.flush();
  }
}

export { Schedule } from './schedule.js';
