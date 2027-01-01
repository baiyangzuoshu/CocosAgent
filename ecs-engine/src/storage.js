// The low 24 bits index a sparse column. Never truncate the handle stored in
// the dense column: its high bits distinguish worlds and slot incarnations.
export const STRIDE = 2 ** 24;
export const slot = id => id & (STRIDE - 1);

const definitions = new WeakSet();
export const isComponent = type => definitions.has(type);

export function component(name, defaults = {}, { id = name, entities = [], transient = [], serialize = true } = {}) {
  for (const key of [name, id]) {
    if (typeof key !== 'string' || !key.trim() || key.includes('\0')) throw new TypeError('Invalid component name or id');
  }
  if (typeof serialize !== 'boolean') throw new TypeError('Invalid serialization policy for ' + id);
  const values = Object.freeze({ ...defaults });
  const refs = new Set(entities), skip = new Set(transient);
  for (const key of [...refs, ...skip]) {
    if (!Object.hasOwn(values, key)) throw new Error(id + ': unknown field ' + key);
  }
  const fields = Object.create(null);
  for (const [key, value] of Object.entries(values)) {
    const type = refs.has(key) ? 'entity' : value === null ? 'opaque' : typeof value;
    if (key === '__proto__' || !['entity', 'number', 'string', 'boolean', 'opaque'].includes(type) ||
        (type === 'number' && !Number.isFinite(value)) || (type === 'entity' && value !== 0)) {
      throw new TypeError('Invalid default for ' + id + '.' + key);
    }
    const policy = !serialize || skip.has(key) || type === 'opaque' ? 'skip' :
      type === 'entity' ? 'persistentId' : 'value';
    fields[key] = Object.freeze({ type, default: value, serialize: policy });
  }
  const result = Object.freeze({ id, name, defaults: values, fields: Object.freeze(fields), serialize });
  definitions.add(result);
  return result;
}

function grow(array, min = 0) {
  let n = array.length * 2;
  while (n < min) n *= 2;
  const copy = new array.constructor(n);
  copy.set(array);
  return copy;
}

export class Pool {
  constructor(type) {
    this.type = type;
    this.keys = Object.keys(type.fields);
    this.data = Object.create(null);
    this.sparse = new Uint32Array(16);
    this.entities = new Float64Array(16);
    this.changed = new Float64Array(16);
    this.added = new Float64Array(16);
    this.size = this.version = this.structuralVersion = this.valueVersion = 0;
    for (const key of this.keys) {
      const kind = type.fields[key].type;
      this.data[key] = kind === 'number' || kind === 'entity' ? new Float64Array(16) : [];
    }
  }

  row(id) {
    const i = this.sparse[slot(id)] - 1;
    return i >= 0 && this.entities[i] === id ? i : -1;
  }

  // One touch per changed row, regardless of how many fields were written.
  touch(i) {
    if (!Number.isInteger(i) || i < 0 || i >= this.size) throw new RangeError(this.type.id + ' invalid row ' + i);
    ++this.valueVersion;
    this.changed[i] = ++this.version;
  }

  insert(id) {
    const s = slot(id);
    if (s >= this.sparse.length) this.sparse = grow(this.sparse, s + 1);
    if (this.size === this.entities.length) {
      this.entities = grow(this.entities);
      this.changed = grow(this.changed);
      this.added = grow(this.added);
      for (const key of this.keys) {
        if (!Array.isArray(this.data[key])) this.data[key] = grow(this.data[key]);
      }
    }
    const i = this.size++;
    this.entities[i] = id;
    this.sparse[s] = i + 1;
    for (const key of this.keys) this.data[key][i] = this.type.defaults[key];
    ++this.structuralVersion;
    this.added[i] = this.changed[i] = ++this.version;
    return i;
  }

  erase(id) {
    const i = this.row(id);
    if (i < 0) return;
    const end = --this.size;
    this.sparse[slot(id)] = 0;
    if (i !== end) {
      const moved = this.entities[end];
      this.entities[i] = moved;
      this.sparse[slot(moved)] = i + 1;
      this.changed[i] = this.changed[end];
      this.added[i] = this.added[end];
    }
    for (const key of this.keys) {
      const col = this.data[key];
      if (i !== end) col[i] = col[end];
      if (Array.isArray(col)) col.pop();
    }
    ++this.structuralVersion;
    ++this.version;
  }

  get byteLength() {
    let bytes = this.sparse.byteLength + this.entities.byteLength + this.changed.byteLength + this.added.byteLength;
    for (const key of this.keys) bytes += this.data[key].byteLength ?? 0;
    return bytes;
  }
}

// A consumer sees a delta between its own reads. A removal followed by a new
// insertion on the same live entity reports both, even if the row is reused.
export class ChangeReader {
  #pool;
  #version = 0;
  #structure = 0;
  #members = new Set();

  constructor(pool) { this.#pool = pool; }
  get version() { return this.#version; }

  read() {
    const pool = this.#pool;
    const result = { version: pool.version, added: [], changed: [], removed: [] };
    if (pool.version === this.#version) return result;
    const membershipChanged = this.#structure !== pool.structuralVersion;
    if (membershipChanged) {
      for (const id of this.#members) {
        const i = pool.row(id);
        if (i < 0 || pool.added[i] > this.#version) result.removed.push(id);
      }
      this.#members.clear();
    }
    for (let i = 0; i < pool.size; i++) {
      const id = pool.entities[i];
      if (membershipChanged) this.#members.add(id);
      if (pool.added[i] > this.#version) result.added.push(id);
      else if (pool.changed[i] > this.#version) result.changed.push(id);
    }
    this.#structure = pool.structuralVersion;
    this.#version = pool.version;
    return result;
  }
}

// Single-component queries use the dense pool directly. Multi-component
// results store full handles, never rows or references to growable columns.
export function matches(pools, id) {
  for (let k = 1; k < pools.length; ++k) {
    if (pools[k].row(id) < 0) return false;
  }
  return true;
}

export class QueryCache {
  #entries = new Map();
  #hits = 0;
  #builds = 0;
  #allocations = 0;
  #allocatedBytes = 0;

  resolve(pools) {
    const key = pools.map(p => p.type.id).sort().join('\0');
    let entry = this.#entries.get(key);
    if (!entry) {
      entry = { versions: new Map(), entities: new Float64Array(0), size: 0 };
      this.#entries.set(key, entry);
    } else if (pools.every(p => entry.versions.get(p) === p.structuralVersion)) {
      ++this.#hits;
      return entry;
    }
    ++this.#builds;
    pools.sort(bySize);
    const first = pools[0];
    entry.size = 0;
    for (let i = 0; i < first.size; ++i) {
      const id = first.entities[i];
      if (!matches(pools, id)) continue;
      if (entry.size === entry.entities.length) {
        entry.entities = entry.size ? grow(entry.entities) : new Float64Array(16);
        ++this.#allocations;
        this.#allocatedBytes += entry.entities.byteLength;
      }
      entry.entities[entry.size++] = id;
    }
    for (const pool of pools) entry.versions.set(pool, pool.structuralVersion);
    return entry;
  }

  stats() {
    let bytes = 0;
    for (const entry of this.#entries.values()) bytes += entry.entities.byteLength;
    return { entries: this.#entries.size, hits: this.#hits, builds: this.#builds, bytes,
      allocations: this.#allocations, allocatedBytes: this.#allocatedBytes };
  }
}

// Deterministic tie-break for A+B and B+A, including the uncached reference path.
export function bySize(a, b) {
  return a.size - b.size || (a.type.id < b.type.id ? -1 : a.type.id > b.type.id ? 1 : 0);
}
