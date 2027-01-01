import { component } from './ecs.js';
import { Hierarchy, Inherited, Local, Rect, Sprite, Transform } from './scene.js';
import { Label } from './ui.js';
import { inMasks, unproject } from './render.js';

export const Control = component('Control', {
  kind: 'button', enabled: 1, pressed: 0, checked: 0, value: 0, text: '', maxLength: 256,
  content: 0, offset: 0, origin: 0, limit: 0, threshold: 7
}, { entities: ['content'], transient: ['pressed'] });

const clamp = (n, max = 1) => Math.max(0, Math.min(n, max));

export function localPoint(world, id, point) {
  const m = world.get(id, Transform), x = point.x - m.tx, y = point.y - m.ty;
  const det = m.a * m.d - m.b * m.c;
  if (Math.abs(det) < 1e-12) return null;
  return { x: (m.d * x - m.c * y) / det, y: (m.a * y - m.b * x) / det };
}

function inside(world, id, p) {
  const r = world.get(id, Rect), local = localPoint(world, id, p);
  return !!local && local.x >= -r.width * r.ax && local.x <= r.width * (1 - r.ax) &&
    local.y >= -r.height * r.ay && local.y <= r.height * (1 - r.ay) && inMasks(world, id, p.x, p.y);
}

export class Input {
  #listeners = new Map();
  #touches = new Map();
  #unbind;
  #focus = 0;
  #editor;
  #engine;

  constructor(engine) { this.#engine = engine; }

  get pointers() { return this.#touches.size; }
  get listeners() {
    let n = 0;
    for (const entries of this.#listeners.values()) n += entries.size;
    return n;
  }

  on(node, type, handler, { capture = false } = {}) {
    if (!node.alive || node.engine !== this.#engine || typeof handler !== 'function') throw new Error('Invalid input listener');
    if (!this.#listeners.has(node.id)) this.#listeners.set(node.id, new Set());
    const entry = { type, handler, capture };
    const listeners = this.#listeners.get(node.id);
    listeners.add(entry);
    return () => {
      listeners.delete(entry);
      if (!listeners.size) this.#listeners.delete(node.id);
    };
  }

  #path(id) {
    const { world } = this.#engine, path = [];
    while (id) {
      path.push(id);
      id = world.get(id, Hierarchy)?.parent;
    }
    return path;
  }

  #live(id) {
    const { world, lifecycle } = this.#engine;
    return world.alive(id) && lifecycle.active(id) && world.get(id, Control)?.enabled !== 0;
  }

  hit(x, y) {
    const { world, tree, frame, width, height } = this.#engine;
    const u = x / width, v = y / height;
    for (let i = frame.views.length - 1; i >= 0; --i) {
      const view = frame.views[i];
      if (view.target || u < view.x || v < view.y || u > view.x + view.width || v > view.y + view.height) continue;
      const point = unproject(view, u, v);
      for (let j = tree.draw.length - 1; j >= 0; --j) {
        const id = tree.draw[j], control = world.get(id, Control);
        if (!control && !this.#listeners.has(id)) continue;
        const state = world.get(id, Inherited);
        if (!state?.active || !state.alpha || !(view.mask & state.mask) || !this.#live(id)) continue;
        if (inside(world, id, point)) return { id, camera: view.id, point };
      }
      if (view.clear) break;
    }
    return null;
  }

  #emit(id, type, input = {}, point) {
    const e = this.#engine;
    if (!this.#live(id)) return;
    const path = this.#path(id);
    const event = { ...input, type, point, target: e.ref(id), stopped: false, defaultPrevented: false,
      stopPropagation() { this.stopped = true; }, preventDefault() { this.defaultPrevented = true; } };
    const invoke = (target, capture, phase) => {
      if (!this.#live(target)) return;
      event.phase = phase;
      event.currentTarget = e.ref(target);
      event.local = point ? localPoint(e.world, target, point) : undefined;
      for (const item of [...(this.#listeners.get(target) ?? [])]) {
        if (item.type === type && item.capture === capture && this.#live(target)) item.handler(event);
      }
    };
    for (let i = path.length - 1; i > 0 && !event.stopped; --i) invoke(path[i], true, 'capture');
    if (!event.stopped) {
      invoke(id, true, 'target');
      invoke(id, false, 'target');
    }
    for (let i = 1; i < path.length && !event.stopped; ++i) invoke(path[i], false, 'bubble');
    return event;
  }

  #press(id, value) {
    const { world } = this.#engine;
    if (!world.has(id, Control)) return;
    if (!value && [...this.#touches.values()].some(p => p.id === id && !p.cancelled)) return;
    world.set(id, Control, { pressed: Number(value) });
  }

  #slider(id, p) {
    const { world } = this.#engine, r = world.get(id, Rect), local = localPoint(world, id, p);
    if (!local || !r.width) return;
    const value = clamp(local.x / r.width + r.ax);
    if (value === world.get(id, Control).value) return;
    this.value(id, value);
    this.#emit(id, 'change', { value }, p);
  }

  value(id, value) {
    const { world } = this.#engine;
    const c = world.get(id, Control);
    if (!c) throw new Error('Missing control');
    if (c.kind === 'edit') {
      const text = Array.from(String(value)).slice(0, c.maxLength).join('');
      world.set(id, Control, { text });
      if (world.has(id, Label)) world.set(id, Label, { text });
    } else if (c.kind === 'toggle') world.set(id, Control, { checked: Number(!!value) });
    else {
      world.set(id, Control, { value: clamp(value) });
      if (world.has(id, Sprite)) world.set(id, Sprite, { mode: 'filled', fillRange: clamp(value) });
    }
  }

  #down(input) {
    const { world } = this.#engine;
    const hit = this.hit(input.x, input.y);
    const key = input.pointerId ?? 0;
    if (this.#touches.has(key)) this.#move({ ...input, type: 'pointercancel' });
    if (this.#focus !== hit?.id) this.#blur();
    if (!hit) return;
    const { id, point } = hit;
    const event = this.#emit(id, 'pointerdown', input, point);
    if (!this.#live(id) || event?.defaultPrevented) return;
    const scroll = this.#path(id).find(n => world.get(n, Control)?.kind === 'scroll' && this.#live(n));
    const c = world.get(id, Control);
    this.#touches.set(key, { ...hit, scroll, start: scroll && localPoint(world, scroll, point),
      offset: scroll && world.get(scroll, Control).offset, cancelled: false, dragging: false });
    if (c?.kind === 'slider') this.#slider(id, point);
    this.#press(id, true);
  }

  #move(input) {
    const e = this.#engine, { world } = e;
    const key = input.pointerId ?? 0, p = this.#touches.get(key);
    if (!p) return;
    const { id, scroll } = p, view = e.frame.views.find(v => v.id === p.camera);
    const ending = input.type !== 'pointermove', cancel = input.type === 'pointercancel';
    if (ending) this.#touches.delete(key);
    if (!view || !this.#live(id)) {
      this.#touches.delete(key);
      this.#press(id, false);
      return;
    }
    const u = input.x / e.width, v = input.y / e.height;
    const point = cancel ? p.point : unproject(view, u, v);
    const c = world.get(id, Control);
    const scrolling = scroll && this.#live(scroll) && world.get(scroll, Control);
    if (scrolling && !cancel && p.start) {
      const here = localPoint(world, scroll, point);
      const delta = here ? here.y - p.start.y : 0;
      if (here && Math.hypot(delta, here.x - p.start.x) > scrolling.threshold) p.dragging = true;
      if (p.dragging && world.alive(scrolling.content)) {
        const offset = clamp(p.offset + delta, scrolling.limit);
        world.set(scroll, Control, { offset });
        world.set(scrolling.content, Local, { y: scrolling.origin + offset });
        this.#emit(scroll, 'scroll', { offset }, point);
      }
    }
    const outside = u < view.x || u > view.x + view.width || v < view.y || v > view.y + view.height ||
      !inside(world, id, point);
    if (!p.cancelled && (cancel || p.dragging || (outside && c?.kind !== 'slider'))) {
      p.cancelled = true;
      this.#press(id, false);
      this.#emit(id, 'pointercancel', input, point);
    }
    if (p.cancelled) return;
    if (c?.kind === 'slider') this.#slider(id, point);
    const event = this.#emit(id, input.type, input, point);
    if (!ending) return;
    this.#press(id, false);
    if (!this.#live(id) || event?.defaultPrevented || outside) return;
    if (c?.kind === 'toggle') {
      this.value(id, !c.checked);
      this.#emit(id, 'change', { checked: !c.checked }, point);
    }
    if (c?.kind === 'edit') this.#edit(id);
    if (!['scroll', 'progress', 'slider'].includes(c?.kind)) this.#emit(id, 'click', input, point);
  }

  #edit(id) {
    this.#focus = id;
    const canvas = this.#engine.canvas;
    if (!canvas?.ownerDocument || this.#editor) return;
    const element = this.#editor = canvas.ownerDocument.createElement('input');
    element.style.cssText = 'position:fixed;left:0;bottom:0;width:1px;opacity:0.01;pointer-events:none';
    element.value = this.#engine.world.get(id, Control).text;
    element.oninput = () => this.#engine.sendInput({ type: 'text', id, text: element.value });
    element.onblur = () => this.#blur();
    canvas.ownerDocument.body.appendChild(element);
    element.focus({ preventScroll: true });
  }

  #blur() {
    this.#focus = 0;
    if (this.#editor) {
      this.#editor.onblur = this.#editor.oninput = null;
      this.#editor.remove();
      this.#editor = null;
    }
  }

  update(inputs) {
    this.cancelInactive();
    for (const input of inputs) {
      const type = input?.type;
      if (type === 'pointerdown') this.#down(input);
      else if (['pointerup', 'pointermove', 'pointercancel'].includes(type)) this.#move(input);
      else if (type === 'blur') {
        for (const pointerId of this.#touches.keys()) this.#move({ type: 'pointercancel', pointerId });
        this.#blur();
      } else if (this.#focus && this.#live(this.#focus)) {
        const id = this.#focus;
        if (type === 'text' && input.id === id) {
          this.value(id, input.text);
          this.#emit(id, 'change', { text: this.#engine.world.get(id, Control).text });
        } else if (type === 'keydown' || type === 'keyup') {
          this.#emit(id, type, input);
          if (type === 'keydown' && ['Enter', 'Escape'].includes(input.key)) this.#blur();
        }
      }
    }
  }

  cancelInactive() {
    if (this.#focus && !this.#live(this.#focus)) this.#blur();
    for (const [key, p] of this.#touches) {
      if (!this.#live(p.id)) { this.#touches.delete(key); this.#press(p.id, false); }
    }
  }

  forget(id) {
    this.#listeners.delete(id);
    if (this.#focus === id) this.#blur();
    for (const [key, p] of this.#touches) if (p.id === id || p.scroll === id) this.#touches.delete(key);
  }

  bind(canvas = this.#engine.canvas, { intercept, keys } = {}) {
    this.#unbind?.();
    const e = this.#engine, win = canvas.ownerDocument.defaultView, off = [];
    const add = (target, type, handler) => {
      target.addEventListener(type, handler);
      off.push(() => target.removeEventListener(type, handler));
    };
    const old = canvas.style.touchAction;
    canvas.style.touchAction = 'none';
    const push = value => { if (!intercept?.(value)) e.sendInput(value); };
    for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) {
      add(canvas, type, event => {
        if (type === 'pointermove' && !event.buttons && !this.#touches.has(event.pointerId)) return;
        const r = canvas.getBoundingClientRect();
        if (!r.width || !r.height) return;
        if (type === 'pointerdown' && event.isTrusted) {
          if (canvas.setPointerCapture) canvas.setPointerCapture(event.pointerId);
          if (e.audio.clips && !e.audio.unlocked) e.audio.unlock().catch(error => e.events.emit('audio', { error: error.message }));
        }
        const x = (event.clientX - r.left) / r.width, y = 1 - (event.clientY - r.top) / r.height;
        const view = e.frame.views.find(v => !v.target);
        push({ type, pointerId: event.pointerId, pointerType: event.pointerType, x: x * e.width, y: y * e.height,
          point: view ? unproject(view, x, y) : null });
      });
    }
    for (const type of ['keydown', 'keyup']) add(win, type, event => {
      if (type === 'keydown' && event.isTrusted && e.audio.clips && !e.audio.unlocked) {
        e.audio.unlock().catch(error => e.events.emit('audio', { error: error.message }));
      }
      if (event.target !== this.#editor && ['INPUT', 'TEXTAREA'].includes(event.target.tagName)) return;
      if (keys && !keys.includes(event.key) && !this.#focus) return;
      if (keys?.includes(event.key) && !this.#focus) event.preventDefault();
      push({ type, key: event.key, repeat: event.repeat });
    });
    add(win, 'blur', () => push({ type: 'blur' }));
    return this.#unbind = () => {
      for (const remove of off) remove();
      canvas.style.touchAction = old;
      this.#unbind = null;
    };
  }

  dispose() {
    this.#unbind?.();
    this.#blur();
    this.#listeners.clear();
    this.#touches.clear();
  }
}
