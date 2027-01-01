import { World } from './ecs.js';
import { systems } from './systems.js';
import { sceneCommands } from './scene-commands.js';
import { FrameClock, Events } from './timeline.js';
import { Lifecycle } from './lifecycle.js';
import { Scripts, ScriptInstances } from './scripts.js';
import { AssetGraph } from './resources.js';
import { SceneManager } from './scenes.js';
import { Input, Control } from './input.js';
import { TextCache } from './text.js';
import { Texture, Textures } from './assets.js';
import { WebGLDevice, HeadlessDevice } from './device.js';
import { Hierarchy, Local, Style, Transform, Inherited, Rect, Sprite, Camera, Quad, Motion } from './scene.js';
import { RenderFrame, pick } from './render.js';
import { Renderer } from './renderer.js';
import { Mask } from './scene.js';
import { Contacts, Collider, ExtraColliders } from './collision.js';
import { Physics, Body } from './physics.js';
import { Animation, Tween, play, tween } from './animation.js';
import { AudioMixer, Voice } from './audio.js';
import { Widget, Label, Layout } from './ui.js';

export * from './ecs.js';
export * from './scripts.js';
export * from './resources.js';
export * from './scenes.js';
export * from './input.js';
export * from './text.js';
export { FrameClock, Events } from './timeline.js';
export * from './scene.js';
export { Renderer } from './renderer.js';
export * from './assets.js';
export * from './device.js';
export * from './collision.js';
export * from './animation.js';
export * from './audio.js';
export * from './physics.js';
export * from './ui.js';
export { pick, unproject } from './render.js';

export class Node {
  constructor(engine, id) {
    this.engine = engine;
    this.id = id;
  }

  get alive() { return !this.engine.disposed && this.engine.world.alive(this.id); }
  get activeInHierarchy() { return this.alive && this.engine.lifecycle.active(this.id); }
  get active() { return !!this.read(Style).active; }
  set active(value) { this.setActive(value); }
  addComponent(type, properties, enabled) { return this.engine.scripts.add(this, type, properties, enabled); }
  getComponent(type) { return this.engine.scripts.get(this, type); }

  #assert(type) {
    if (this.engine.disposed) throw new Error('Stale node ' + this.id + ' on disposed engine');
    this.engine.world.assert(this.id, type);
  }

  read(type) {
    this.#assert(type);
    return this.engine.world.get(this.id, type);
  }

  set(type, data) {
    this.#assert(type);
    this.engine.world.set(this.id, type, data);
    if ((type === Style && data?.active !== undefined) || (type === Hierarchy && data?.parent !== undefined)) {
      this.engine.lifecycle.sync();
      this.engine.input.cancelInactive();
    }
    return this;
  }

  setPosition(x, y) { return this.set(Local, { x, y }); }
  setScale(sx, sy = sx) { return this.set(Local, { sx, sy }); }
  setAngle(angle) { return this.set(Local, { angle }); }
  setSize(width, height) { return this.set(Rect, { width, height }); }
  setAnchor(ax, ay) { return this.set(Rect, { ax, ay }); }
  setOpacity(value) { return this.set(Style, { opacity: Math.max(0, Math.min(255, value)) }); }
  setActive(active) { return this.set(Style, { active: Number(!!active) }); }
  setZ(z) { return this.set(Hierarchy, { z }); }
  setGroup(group) { return this.set(Style, { group }); }
  camera(options = {}) {
    const previous = this.read(Camera)?.target ?? 0;
    const target = options.target ?? previous;
    if (target && !this.engine.world.get(target, Texture)?.source?.renderTarget) throw new Error('Invalid render target');
    this.set(Camera, options);
    if (target !== previous) {
      if (target) this.engine.textures.retain(target);
      if (previous) this.engine.textures.release(previous);
    }
    return this;
  }
  mask(enabled = true) {
    if (!this.read(Quad)) this.set(Quad, {});
    return this.set(Mask, { enabled: Number(enabled) });
  }
  widget(options) { return this.set(Widget, options); }
  layout(options) { return this.set(Layout, options); }
  on(type, handler, options) { return this.engine.input.on(this, type, handler, options); }
  control(kind, options = {}) {
    if (!['button', 'toggle', 'slider', 'progress', 'edit', 'scroll'].includes(kind)) throw new Error('Unknown control ' + kind);
    const data = { ...Control.defaults, ...options, kind };
    if (kind === 'scroll') {
      const content = this.engine.ref(data.content);
      if (content.read(Hierarchy).parent !== this.id) throw new Error('Scroll content must be a child');
      data.origin = content.read(Local).y;
      data.limit = options.limit ?? Math.max(0, content.read(Rect).height - this.read(Rect).height);
      this.mask();
    }
    this.set(Control, data);
    if (kind === 'slider' || kind === 'progress') this.setValue(data.value);
    if (kind === 'edit') this.setValue(data.text);
    return this;
  }
  setValue(value) { this.engine.input.value(this.id, value); return this; }
  setInteractable(enabled) {
    if (!this.read(Control)) throw new Error('Missing control');
    this.set(Control, { enabled: Number(enabled) });
    this.engine.input.cancelInactive();
    return this;
  }
  label(text, options = {}) { return this.set(Label, { ...options, text: String(text) }); }

  collider(options = {}) {
    if (!['box', 'circle'].includes(options.shape ?? 'circle')) throw new Error('Unsupported collider');
    if (options.group !== undefined && (!Number.isInteger(options.group) || options.group < 0 || options.group > 31)) {
      throw new Error('Invalid collider group');
    }
    return this.set(Collider, { ...Collider.defaults, ...options });
  }

  addCollider(options = {}) {
    if (!this.read(Collider)) return this.collider(options);
    const values = { ...Collider.defaults, ...options };
    if (!['box', 'circle'].includes(values.shape) || !Number.isInteger(values.group) ||
        values.group < 0 || values.group > 31) throw new Error('Invalid collider');
    const row = {};
    for (const [field, value] of Object.entries(values)) {
      if (typeof value !== Collider.fields[field]?.type || (typeof value === 'number' && !Number.isFinite(value))) {
        throw new Error('Invalid collider field ' + field);
      }
      row[field] = Object.freeze([value]);
    }
    const items = this.read(ExtraColliders)?.items ?? [];
    return this.set(ExtraColliders, { items: Object.freeze([...items, Object.freeze(row)]) });
  }

  body(options = {}) {
    const spec = { ...Body.defaults, ...options };
    if (!['dynamic', 'kinematic', 'static'].includes(spec.type) || spec.mass <= 0 ||
        spec.restitution < 0 || spec.restitution > 1) throw new Error('Invalid body');
    return this.set(Body, spec);
  }

  play(clip, options) { return play(this, clip, options); }
  tween(type, values, duration, ease) { return tween(this, type, values, duration, ease); }

  motion(options) {
    const { x, y, angle } = this.read(Local);
    return this.set(Motion, { x, y, angle, ...options });
  }

  setParent(parent) {
    this.engine.checkParent(parent);
    const id = parent?.id ?? 0, world = this.engine.world;
    if (this.read(Hierarchy).parent === id) return this;
    for (let p = id; p; p = world.get(p, Hierarchy).parent) {
      if (p === this.id) throw new Error('Hierarchy cycle');
    }
    return this.set(Hierarchy, { parent: id, arrival: ++this.engine.arrival });
  }

  sprite(texture, options = {}) {
    const previous = this.read(Sprite)?.texture;
    const { textures, world } = this.engine;
    if (!world.has(texture, Texture)) throw new Error('Unknown texture');
    this.set(Sprite, { ...Sprite.defaults, ...options, texture });
    if (!world.has(this.id, Quad)) this.set(Quad, {});
    if (previous !== texture) {
      textures.retain(texture);
      if (previous) textures.release(previous);
    }
    return this;
  }

  removeSprite() {
    const texture = this.read(Sprite)?.texture;
    if (texture) {
      this.engine.world.remove(this.id, Sprite);
      if (!this.read(Mask)) this.engine.world.remove(this.id, Quad);
      this.engine.textures.release(texture);
    }
    return this;
  }

  destroy() {
    if (this.alive) this.engine.commands.destroy(this.id);
  }
}

// Display frames can contain zero or several fixed simulation steps.
export class Engine {
  schedule = systems();
  frame = new RenderFrame();
  contacts = new Contacts();
  tree = { version: -1, levels: [], draw: [], children: new Map() };
  lifecycle = new Lifecycle(this);
  scripts = new Scripts(this, Node);
  assets = new AssetGraph(this);
  scenes = new SceneManager(this);
  input = new Input(this);
  text = new TextCache(this);
  physics = new Physics();
  audio = new AudioMixer(this);
  design = null;
  inputs = [];
  syncPoints = [];
  idle = false;
  #queuedInputs = [];
  arrival = 0;
  disposed = false;
  lost = false;
  stats = {};
  #raf = null;
  #last = null;
  #ticking = false;
  #lost = event => { event.preventDefault(); this.lost = true; };
  #restore = () => {
    this.device.init();
    this.textures.restore();
    this.renderer.reset();
    this.frame.forceUpload = true;
    this.frame.revision = '';
    this.lost = false;
  };

  constructor({ canvas, width = 960, height = 640, device, decode, cacheQueries = true,
    fixedDt = 1 / 60, maxSteps = 5, eventRetention = 2, rendering } = {}) {
    this.clock = new FrameClock(fixedDt, maxSteps);
    this.events = new Events(eventRetention);
    this.world = new World({ cacheQueries, sceneCommands: sceneCommands(this) });
    this.commands = this.world.commands;
    this.world.register(Hierarchy, Local, Style, Transform, Inherited, Rect, Sprite, Camera, Quad, Motion,
      Widget, Label, Collider, Texture, ScriptInstances, Mask, Control, Layout,
      Animation, Tween, ExtraColliders, Body, Voice);
    this.world.resources.set(Physics, this.physics);
    this.world.resources.set(AudioMixer, this.audio);
    this.world.resources.set(Input, this.input);
    this.world.resources.set(TextCache, this.text);
    this.world.resources.set(Scripts, this.scripts);
    this.world.resources.set(AssetGraph, this.assets);
    this.world.resources.set(SceneManager, this.scenes);
    this.canvas = canvas;
    this.resize(width, height);
    this.device = device ?? (canvas ? new WebGLDevice(canvas) : new HeadlessDevice());
    this.textures = new Textures(this.world, this.device, decode);
    this.renderer = new Renderer(this, rendering);
    this.world.resources.set(Renderer, this.renderer);
    this.world.resources.set(RenderFrame, this.frame);
    this.world.resources.set(Contacts, this.contacts);
    this.world.resources.set(Textures, this.textures);
    this.world.resources.set(FrameClock, this.clock);
    this.world.resources.set(Events, this.events);
    if (this.device instanceof WebGLDevice) {
      canvas.addEventListener('webglcontextlost', this.#lost);
      canvas.addEventListener('webglcontextrestored', this.#restore);
    }
  }

  resize(width, height) {
    if (!(width > 0 && height > 0 && Number.isFinite(width + height))) throw new RangeError('Invalid size');
    this.width = width;
    this.height = height;
    this.frame.revision = '';
    if (this.canvas) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
  }

  setDesignResolution(width, height, policy = 'showAll') {
    if (!(width > 0 && height > 0 && Number.isFinite(width + height)) ||
        !['showAll', 'stretch', 'fixedWidth', 'fixedHeight'].includes(policy)) throw new Error('Invalid design resolution');
    this.design = { width, height, policy };
    this.frame.revision = '';
  }

  get viewport() {
    const { width, height, design } = this;
    const view = { x: 0, y: 0, w: 1, h: 1, width, height };
    if (!design) return view;
    const ratio = width / height;
    view.width = design.policy === 'fixedHeight' ? design.height * ratio : design.width;
    view.height = design.policy === 'fixedWidth' ? design.width / ratio : design.height;
    if (design.policy === 'showAll') {
      const scale = Math.min(width / design.width, height / design.height);
      view.w = design.width * scale / width;
      view.h = design.height * scale / height;
      view.x = (1 - view.w) / 2;
      view.y = (1 - view.h) / 2;
    }
    return view;
  }

  checkParent(parent) {
    if (parent != null && (parent.engine !== this || !parent.alive ||
        this.lifecycle.destroying.has(parent.id))) throw new Error('Invalid parent');
  }

  node(name = '', parent = null, persistentId) {
    if (this.disposed) throw new Error('Disposed engine');
    this.checkParent(parent);
    if (typeof name !== 'string') throw new TypeError('Expected a node name');
    const id = this.world.create(persistentId);
    this.world.set(id, Hierarchy, { name, parent: parent?.id ?? 0, arrival: ++this.arrival });
    for (const type of [Local, Transform, Style, Inherited, Rect]) this.world.set(id, type);
    return new Node(this, id);
  }

  texture(key, source) { return this.textures.request(key, source); }

  renderTarget(key, width, height) {
    if (![width, height].every(v => Number.isSafeInteger(v) && v > 0)) throw new Error('Invalid target size');
    const id = this.texture(key, { renderTarget: true, width, height });
    const t = this.world.get(id, Texture).source;
    if (!t?.renderTarget || t.width !== width || t.height !== height) throw new Error('Conflicting render target ' + key);
    return id;
  }

  ref(id) {
    if (!this.world.has(id, Hierarchy) || this.disposed) throw new Error('Not a live node');
    return new Node(this, id);
  }

  pick(x, y) {
    const id = pick(this, x / this.width, y / this.height);
    return id ? new Node(this, id) : null;
  }

  get time() { return this.clock.time; }
  get dt() { return this.clock.dt; }

  sendInput(value) {
    if (this.disposed) throw new Error('Disposed engine');
    this.#queuedInputs.push(structuredClone(value));
  }

  pause() { this.clock.paused = true; this.audio.setPaused(true); }
  resume() { this.clock.paused = false; this.audio.setPaused(false); this.#last = null; }
  advance(delta) { return this.#display(delta, false); }
  stepOnce() { return this.step(this.clock.fixedDt); }
  step(dt = 0) { return this.#display(dt, true); }

  #display(delta, manual) {
    if (this.disposed || this.#ticking) throw new Error('Invalid engine state');
    if (this.lost) return this.stats;
    const count = this.clock.begin(delta, manual);
    this.#ticking = true;
    this.syncPoints = [];
    this.schedule.beginFrame();
    this.stats = { transforms: 0, inherited: 0, quads: 0, reindexed: false,
      textures: 0, visible: 0, culled: 0, uploadBytes: 0, drawCalls: 0 };
    try {
      if (!count) {
        this.idle = true;
        this.contacts.events.length = 0;
        this.schedule.run(this, 'idle');
        this.idle = false;
      }
      for (let i = 0; i < count; i++) {
        this.clock.simulate(manual ? delta : this.clock.fixedDt);
        this.events.begin(this.clock.tick);
        this.inputs = this.#queuedInputs;
        this.#queuedInputs = [];
        for (const input of this.inputs) this.events.emit('input', input);
        this.schedule.run(this, 'step');
        this.inputs = [];
      }
      this.onBeforeDraw?.(this);
      this.schedule.run(this, 'render');
      this.onAfterDraw?.(this);
      this.onFrame?.(this);
      return this.stats;
    } catch (error) {
      this.frame.revision = '';
      this.frame.forceUpload = true;
      throw error;
    } finally {
      this.inputs = [];
      this.idle = false;
      this.#ticking = false;
    }
  }

  start() {
    if (this.disposed) throw new Error('Disposed engine');
    if (this.#raf !== null) return;
    const tick = now => {
      const dt = this.#last === null ? 0 : Math.max(0, (now - this.#last) / 1000);
      this.#last = now;
      this.advance(dt);
      if (this.#raf !== null) this.#raf = requestAnimationFrame(tick);
    };
    this.#raf = requestAnimationFrame(tick);
  }

  stop() {
    if (this.#raf !== null) cancelAnimationFrame(this.#raf);
    this.#last = this.#raf = null;
  }

  dispose() {
    if (this.disposed) return;
    this.stop();
    this.canvas?.removeEventListener('webglcontextlost', this.#lost);
    this.canvas?.removeEventListener('webglcontextrestored', this.#restore);
    this.scenes.dispose();
    const failures = [];
    // Dispose active hierarchies without replaying the caller's queued work.
    const roots = [...this.world.query(Hierarchy)].filter(id => !this.world.get(id, Hierarchy).parent);
    if (roots.length) sceneCommands(this).destroy(roots, failures);
    this.assets.dispose();
    this.input.dispose();
    this.audio.dispose();
    this.physics.dispose();
    this.text.dispose();
    this.lifecycle.clear();
    this.scripts.clear();
    this.#queuedInputs = [];
    this.textures.dispose();
    this.renderer.dispose();
    this.device.dispose();
    this.disposed = true;
    if (failures.length) throw new AggregateError(failures, 'Engine disposal callback failed');
  }
}
