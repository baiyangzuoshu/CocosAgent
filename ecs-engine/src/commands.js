// Tickets allow a command to refer to an entity created earlier in the same
// buffer without reserving a real slot while a query is locked.
const tickets = new WeakMap();
const resolve = target => typeof target === 'number' ? target : tickets.get(target)?.id;
const reference = target => resolve(target) || tickets.get(target)?.key || 0;

export class CommandBuffer {
  #world;
  #scene;
  #guard;
  #queue = [];
  #sequence = 0;
  #flushing = false;
  last = [];

  constructor(world, scene, guard) {
    this.#world = world;
    this.#scene = scene;
    this.#guard = guard;
  }

  #target(value) {
    if (typeof value === 'number' && Number.isSafeInteger(value) && value > 0) return value;
    if (tickets.get(value)?.owner === this) return value;
    if (value?.engine?.world === this.#world && Number.isSafeInteger(value.id)) return value.id;
    throw new TypeError('Expected an entity, node or ticket in this World');
  }

  #push(op, target, options = {}) {
    const command = { sequence: ++this.#sequence, op, target, ...options };
    this.#queue.push(command);
    return command;
  }

  #create(op, options) {
    const state = { owner: this, id: 0, key: 'new#' + (this.#sequence + 1) };
    const ticket = Object.freeze({ get id() { return state.id; }, key: state.key });
    tickets.set(ticket, state);
    this.#push(op, ticket, options);
    return ticket;
  }

  create(persistentId) { return this.#create('create', { persistentId }); }

  node(name, parent = null, persistentId) {
    if (!this.#scene) throw new Error('Node commands require an engine');
    return this.#create('node', { name, parent: parent === null ? 0 : this.#target(parent), persistentId });
  }

  set(target, type, values = {}) {
    const patch = Object.freeze({ ...values });
    this.#push('set', this.#target(target), { type, patch });
  }

  remove(target, type) { this.#push('remove', this.#target(target), { type }); }

  reparent(target, parent = null) {
    if (!this.#scene) throw new Error('Reparent requires an engine');
    this.#push('reparent', this.#target(target), { parent: parent === null ? 0 : this.#target(parent) });
  }

  destroy(target) {
    target = this.#target(target);
    this.#push('destroy', target);
    const id = resolve(target);
    if (id && this.#world.alive(id)) this.#scene?.disable(id);
  }

  #describe(c) {
    const item = { sequence: c.sequence, op: c.op, target: reference(c.target) };
    if (c.type) item.component = c.type.id;
    if (c.patch) item.fields = Object.keys(c.patch);
    if (c.parent !== undefined) item.parent = reference(c.parent);
    if (c.name !== undefined) item.name = c.name;
    if (c.persistentId !== undefined) item.persistentId = c.persistentId;
    return item;
  }

  get pending() { return this.#queue.map(c => this.#describe(c)); }

  // A flush consumes only its entry snapshot. Work enqueued by destruction
  // callbacks is retained for the next synchronization point.
  flush() {
    this.#guard();
    if (this.#flushing) throw new Error('Recursive command flush');
    this.#flushing = true;
    const batch = this.#queue;
    this.#queue = [];
    this.last = batch.map(c => this.#describe(c));
    try {
      this.#execute(batch);
      return this.last;
    } finally {
      this.#flushing = false;
    }
  }

  #execute(batch) {
    const world = this.#world, scene = this.#scene;
    const targets = new Set(), moves = new Map(), roots = new Map();
    const key = target => resolve(target) || target;
    const mark = (i, status, reason) => Object.assign(this.last[i], { status, reason });
    const drop = (i, why) => mark(i, 'dropped', why);
    const merge = (i, why) => mark(i, 'merged', why);
    for (const [i, c] of batch.entries()) {
      const target = key(c.target);
      if (c.op === 'destroy') targets.add(target);
      if (c.op === 'reparent') moves.set(target, i);
    }
    for (const [i, c] of batch.entries()) {
      const { op, type, target } = c;
      const id = resolve(target);
      const canceled = targets.has(target) && !id;
      if (canceled) { drop(i, 'create-cancelled'); continue; }
      if (op === 'destroy') {
        if (!world.alive(id)) drop(i, 'stale-target');
        else if (scene && !scene.canDestroy(id)) drop(i, 'managed-texture');
        else if (roots.has(id)) merge(i, 'duplicate-destroy');
        else roots.set(id, i);
        continue;
      }
      if (targets.has(key(target))) { drop(i, 'destroy-wins'); continue; }
      if (op === 'reparent' && moves.get(key(target)) !== i && moves.get(target) !== i) {
        merge(i, 'superseded-parent');
        continue;
      }
      const parent = resolve(c.parent);
      if (c.parent && (!world.alive(parent) || targets.has(key(c.parent)))) {
        drop(i, 'unavailable-parent');
        continue;
      }
      try {
        if (op === 'create' || op === 'node') {
          const created = op === 'node' ? scene.create(c.name, parent, c.persistentId) : world.create(c.persistentId);
          tickets.get(target).id = created;
          this.last[i].entity = created;
        } else if (!world.alive(id)) {
          drop(i, 'stale-target');
          continue;
        } else if (op === 'reparent') {
          scene.reparent(id, parent);
        } else if (op === 'remove') {
          if (!world.has(id, type)) { drop(i, 'absent-component'); continue; }
          if (!scene?.remove(id, type)) world.remove(id, type);
        } else {
          const patch = { ...c.patch };
          for (const [field, value] of Object.entries(patch)) {
            if (type.fields[field]?.type === 'entity' && tickets.has(value)) {
              if (!resolve(value) || tickets.get(value).owner !== this) throw new Error('Unresolved entity ticket ' + field);
              patch[field] = resolve(value);
            }
          }
          const pool = world.pool(type), version = pool.version;
          if (!scene?.set(id, type, patch)) world.set(id, type, patch);
          if (pool.version === version) { merge(i, 'unchanged'); continue; }
        }
        mark(i, 'executed', 'applied');
      } catch (error) {
        // Invalid commands are isolated. Subsequent independent targets still run.
        drop(i, error.message);
      }
    }
    if (!roots.size) return;
    const failures = [];
    const covered = scene?.destroy(roots.keys(), failures) ?? new Set();
    for (const [id, i] of roots) {
      if (covered.has(id)) merge(i, 'destroyed-with-parent');
      else {
        if (world.alive(id)) world.destroy(id);
        mark(i, 'executed', 'destroyed');
      }
    }
    if (failures.length) throw new AggregateError(failures, 'Destruction callback failed: ' + failures[0].message);
  }
}
