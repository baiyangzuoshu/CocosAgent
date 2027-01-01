import { component } from './ecs.js';
import { Label } from './ui.js';
import { Rect } from './scene.js';

// Instances live on their owning entity. Object references are resolved by
// the asset reader, never by executing strings in a scene or prefab.
export const ScriptInstances = component('ScriptInstances', { items: null }, { serialize: false });
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const state = new WeakMap();
const hooks = ['onLoad', 'onEnable', 'start', 'update', 'lateUpdate', 'onDisable', 'onDestroy'];

export function scriptId(uuid, prefix = 5) {
  if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(uuid) || ![2, 5].includes(prefix)) {
    throw new TypeError('Invalid script UUID ' + uuid);
  }
  const hex = uuid.replaceAll('-', '').toLowerCase();
  let result = hex.slice(0, prefix);
  for (let i = prefix; i < hex.length; i += 3) {
    const group = parseInt(hex.slice(i, i + 3), 16);
    result += alphabet[group >> 6] + alphabet[group & 63];
  }
  return result;
}

export class Component {
  get node() { return state.get(this).node; }
  get isValid() { return this.node.alive && !state.get(this).disposed; }
  get enabled() { return state.get(this).enabled; }
  set enabled(value) {
    const s = state.get(this);
    if (!this.isValid) throw new Error('Stale component');
    if (s.enabled === !!value || s.removing) return;
    s.enabled = !!value;
    this.node.engine.lifecycle.sync();
  }
  get enabledInHierarchy() { return this.enabled && this.isValid && !state.get(this).removing && this.node.activeInHierarchy; }
  getComponent(type) { return this.node.getComponent(type); }
  destroy() {
    const s = state.get(this);
    if (s.removing || !this.isValid || !s.detach) return false;
    s.removing = true;
    this.node.engine.scripts.remove(this);
    return true;
  }
}

export class LabelComponent extends Component {
  get string() { return this.node.read(Label).text; }
  set string(text) {
    const label = this.node.read(Label);
    if (!label) throw new Error('Missing Label');
    text = String(text);
    this.node.set(Label, { text });
    if (this.autoSize && text !== label.text && typeof document !== 'undefined') {
      const ctx = document.createElement('canvas').getContext('2d');
      ctx.font = label.size + 'px ' + label.font;
      this.node.set(Rect, { width: Math.ceil(ctx.measureText(text).width) });
    }
  }
}

function schema(properties = {}) {
  const fields = new Map();
  for (const [name, spec] of Object.entries(properties)) {
    if (name in Component.prototype || name === '__proto__' || hooks.includes(name)) {
      throw new Error('Reserved script property ' + name);
    }
    const info = spec && typeof spec === 'object' && Object.hasOwn(spec, 'default') ? spec :
      typeof spec === 'function' ? { type: spec, default: null } : { default: spec };
    fields.set(name, info);
  }
  return fields;
}

export class Scripts {
  #classes = new Map();
  #types = new Set();
  #removals = new Set();
  #next = 0;

  constructor(engine, Node) {
    this.engine = engine;
    this.cc = Object.freeze({ Component, Label: LabelComponent, Node,
      isValid: obj => !!(obj?.isValid ?? obj?.alive) });
  }

  nextInstance() { return 'asset-' + (++this.#next); }

  register(meta, install) {
    if (typeof install !== 'function' || meta?.importer !== 'javascript' || meta.isPlugin) {
      throw new TypeError('Expected a project script module and JavaScript metadata');
    }
    const uuid = meta.uuid, id = scriptId(uuid);
    if (this.#classes.has(id)) throw new Error('Duplicate script ' + id);
    let Type;
    const Class = spec => {
      if (Type || spec.extends !== Component) throw new Error('Expected one cc.Class extending cc.Component');
      const order = spec.editor?.executionOrder ?? 0;
      if (!Number.isFinite(order)) throw new Error('Invalid execution order');
      Type = class extends Component {};
      Object.assign(Type, { id, uuid, order, properties: schema(spec.properties) });
      for (const [name, fn] of Object.entries(spec)) {
        if (typeof fn !== 'function' || name === 'extends') continue;
        if (name in Component.prototype) throw new Error('Reserved component method ' + name);
        Type.prototype[name] = fn;
      }
      return Type;
    };
    install(Object.freeze({ ...this.cc, Class }));
    if (!Type) throw new Error('Module did not register a cc.Class');
    for (const key of [id, uuid, scriptId(uuid, 2)]) this.#classes.set(key, Type);
    this.#types.add(Type);
    return Type;
  }

  type(id) { return this.#classes.get(id); }
  all(node) { return node.read(ScriptInstances)?.items ?? []; }

  get(node, type) {
    const Type = typeof type === 'string' ? this.type(type) : type;
    if (Type === LabelComponent || type === 'cc.Label') {
      return node.read(Label) ? this.label(node) : null;
    }
    return this.all(node).find(instance => typeof Type === 'function' && instance instanceof Type) ?? null;
  }

  #labels = new Map();

  label(node) {
    // References to the same native component share a proxy even when a
    // new Node handle for the same entity is passed to getComponent().
    const cache = this.#labels;
    if (!cache.has(node.id)) {
      const label = new LabelComponent();
      state.set(label, { node, enabled: true });
      cache.set(node.id, label);
    }
    return cache.get(node.id);
  }

  forget(id) { this.#labels.delete(id); }

  allocate(node, Type, enabled = true) {
    if (typeof Type === 'string') Type = this.type(Type);
    if (!this.#types.has(Type) || node.engine !== this.engine || !node.alive) throw new Error('Unknown script or node');
    const instance = new Type();
    state.set(instance, { node, enabled, removing: false, disposed: false });
    for (const [key, spec] of Type.properties) {
      instance[key] = typeof spec.default === 'function' ? spec.default() : structuredClone(spec.default);
    }
    node.set(ScriptInstances, { items: Object.freeze([...this.all(node), instance]) });
    return instance;
  }

  attach(instance) {
    const s = state.get(instance), node = s.node, callbacks = {};
    if (s.detach || s.disposed) throw new Error('Invalid script attachment');
    for (const name of hooks) {
      if (typeof instance[name] !== 'function') continue;
      callbacks[name] = (_, dt) => {
        this.onInvoke?.(instance, name);
        if (dt === undefined) instance[name]();
        else instance[name](dt);
      };
    }
    // Install the removal handle before onLoad can destroy this instance.
    this.engine.lifecycle.batch(() => {
      s.detach = this.engine.lifecycle.observe(node, callbacks, {
        order: instance.constructor.order, enabled: () => s.enabled && !s.removing,
        dispose: () => { s.disposed = true; this.#removals.delete(instance); }
      });
    });
    return instance;
  }

  add(node, type, properties = {}, enabled = true) {
    const instance = this.allocate(node, type, enabled);
    try {
      for (const [key, value] of Object.entries(properties)) {
        if (!instance.constructor.properties.has(key)) throw new Error('Unknown script property ' + key);
        instance[key] = value;
      }
      return this.attach(instance);
    } catch (error) {
      this.#detach(instance, false);
      throw error;
    }
  }

  remove(instance) {
    this.#removals.add(instance);
    this.engine.lifecycle.sync();
  }

  #detach(instance, destroy) {
    const s = state.get(instance), node = s.node;
    if (s.disposed || !node.alive) return;
    try { s.detach?.(destroy); }
    finally {
      s.disposed = true;
      const items = this.all(node).filter(item => item !== instance);
      if (items.length) node.set(ScriptInstances, { items: Object.freeze(items) });
      else this.engine.world.remove(node.id, ScriptInstances);
    }
  }

  pending() { return [...this.#removals]; }

  commit(pending) {
    for (const instance of pending) this.#detach(instance, true);
  }

  clear() {
    this.#labels.clear();
    this.#removals.clear();
  }
}
