// Stage tokens express causality. The access lists describe the state touched
// by a system and are checked independently of the chosen topological order.
const list = (items = []) => Object.freeze([...new Set(items)]);
const overlap = (x, y) => x === y || x.startsWith(y + '.') || y.startsWith(x + '.');

function problem(message, systems, fields = []) {
  const detail = [...new Set(fields)];
  throw Object.assign(new Error(message + ' [' + systems.join(' -> ') + ']' +
    (detail.length ? ' ' + detail.join(', ') : '')), { systems, fields: detail });
}

function conflicts(a, b) {
  const fields = new Set();
  for (const [first, second] of [[a, b], [b, a]]) {
    for (const x of first.access.write) {
      for (const y of [...second.access.read, ...second.access.write]) {
        if (overlap(x, y)) fields.add(x.length > y.length ? x : y);
      }
    }
  }
  return [...fields];
}

export class Schedule {
  #systems = new Map();
  #external;
  #plan;
  #running = false;
  timings = new Map();
  order = [];

  constructor({ external = [] } = {}) { this.#external = new Set(external); }

  add(name, { reads, writes, after, before, phase = 'step', idle = false, access = {} }, run) {
    if (this.#running) throw new Error('Cannot edit a running schedule');
    if (this.#systems.has(name)) throw new Error('Duplicate system ' + name);
    if (!name || !['step', 'render'].includes(phase)) {
      throw new TypeError('Invalid system ' + name);
    }
    const state = Object.freeze({ read: list(access.read), write: list(access.write) });
    for (const field of [...state.read, ...state.write]) {
      if (typeof field !== 'string' || !/^(component|resource|external)(\.[\w-]+)*$/.test(field)) {
        problem('Invalid access declaration', [name], [field]);
      }
    }
    this.#systems.set(name, Object.freeze({ name, phase, idle, access: state, reads: list(reads),
      writes: list(writes), after: list(after), before: list(before), run }));
    this.#plan = undefined;
    return this;
  }

  compile() {
    const systems = [...this.#systems.values()];
    const producers = new Map();
    const deps = new Map(systems.map(s => [s.name, new Map()]));
    const edge = (from, to, reason) => {
      if (!deps.has(from) || !deps.has(to)) problem('Unknown system dependency', [from, to], [reason]);
      deps.get(to).set(from, reason);
    };
    for (const s of systems) {
      for (const token of s.writes) {
        if (producers.has(token)) problem('Multiple producers', [producers.get(token), s.name], [token]);
        producers.set(token, s.name);
      }
      for (const name of s.after) edge(name, s.name, 'after');
      for (const name of s.before) edge(s.name, name, 'before');
      // Every fixed simulation step completes before any presentation work.
      if (s.phase === 'render') {
        for (const t of systems) if (t.phase === 'step') edge(t.name, s.name, 'step/render');
      }
    }
    for (const s of systems) {
      for (const token of s.reads) {
        const from = producers.get(token);
        if (!from && !this.#external.has(token)) problem('Missing producer', [s.name], [token]);
        if (from) edge(from, s.name, token);
      }
    }
    const plan = [], stack = [], ancestors = new Map();
    const visit = name => {
      if (ancestors.has(name)) return ancestors.get(name);
      if (stack.includes(name)) {
        const cycle = [...stack.slice(stack.indexOf(name)), name];
        const fields = cycle.slice(1).flatMap((from, i) => [deps.get(cycle[i]).get(from),
          ...conflicts(this.#systems.get(from), this.#systems.get(cycle[i]))]);
        problem('Dependency cycle', cycle, fields);
      }
      stack.push(name);
      const parents = new Set();
      for (const from of deps.get(name).keys()) {
        parents.add(from);
        for (const indirect of visit(from)) parents.add(indirect);
      }
      stack.pop();
      ancestors.set(name, parents);
      plan.push(this.#systems.get(name));
      return parents;
    };
    for (const s of systems) visit(s.name);
    for (let i = 0; i < plan.length; ++i) {
      for (const other of plan.slice(i + 1)) {
        const first = plan[i];
        if (ancestors.get(other.name).has(first.name)) continue;
        const fields = conflicts(first, other);
        if (fields.length) problem('Unordered access conflict', [first.name, other.name], fields);
      }
    }
    this.#plan = plan;
    return plan.map(s => s.name);
  }

  describe() {
    if (!this.#plan) this.compile();
    return this.#plan.map(({ run, ...metadata }) => metadata);
  }

  beginFrame() {
    this.timings.clear();
    this.order = [];
  }

  run(context, phase = 'all') {
    if (this.#running) throw new Error('Recursive schedule');
    if (!this.#plan) this.compile();
    if (phase === 'all') this.beginFrame();
    this.#running = true;
    try {
      for (const s of this.#plan) {
        if (phase === 'idle' ? !s.idle : phase !== 'all' && phase !== s.phase) continue;
        this.order.push(s.name);
        const start = performance.now();
        try {
          if (typeof s.run !== 'function') throw new TypeError('Missing system callback');
          s.run(context);
        } catch (cause) {
          const error = new Error('[system=' + s.name + '] ' + (cause?.message ?? String(cause)), { cause });
          throw Object.assign(error, { system: s.name, worldId: cause?.worldId ?? context?.world?.id,
            entity: cause?.entity, component: cause?.component, field: cause?.field });
        } finally {
          this.timings.set(s.name, (this.timings.get(s.name) ?? 0) + performance.now() - start);
        }
      }
    } finally {
      this.#running = false;
    }
  }
}
