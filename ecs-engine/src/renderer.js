import { Texture } from './assets.js';

// One optional atlas page. Replicate the outer texels for linear filtering.
// Sources that do not fit keep their original binding.
function blit(image, out, side, x, y) {
  const { width: w, height: h } = image;
  let data = image.data;
  if (!data) {
    if (typeof document === 'undefined') return false;
    const scratch = document.createElement('canvas');
    scratch.width = w;
    scratch.height = h;
    const ctx = scratch.getContext('2d');
    ctx.drawImage(image, 0, 0);
    data = ctx.getImageData(0, 0, w, h).data;
  }
  for (let j = -1; j <= h; ++j) {
    const row = Math.min(h - 1, Math.max(0, j)) * w;
    for (let i = -1; i <= w; ++i) {
      const src = (row + Math.min(w - 1, Math.max(0, i))) * 4;
      out.set(data.subarray(src, src + 4), ((j + y) * side + i + x) * 4);
    }
  }
  return true;
}

export class Renderer {
  #materials = new Map();
  #atlas = new Map();
  #page;
  #revision = '';
  version = 0;
  atlasBytes = 0;
  atlasUploadBytes = 0;

  constructor(engine, { incremental = true, reuseBatches = true, textureSlots = 1, atlasSize = 0 } = {}) {
    if (!Number.isInteger(textureSlots) || textureSlots < 1 || textureSlots > 4) throw new RangeError('Expected 1 to 4 texture slots');
    if (!Number.isInteger(atlasSize) || atlasSize < 0 || atlasSize > 4096) throw new RangeError('Invalid atlas size');
    this.engine = engine;
    this.textureSlots = textureSlots;
    this.atlasSize = atlasSize;
    this.incremental = incremental;
    this.reuseBatches = reuseBatches;
    this.material('default');
  }

  material(name, { shader = 'sprite', blend = 'alpha' } = {}) {
    if (!['sprite', 'gray', 'invert'].includes(shader) || !['alpha', 'add', 'opaque'].includes(blend)) {
      throw new Error('Invalid shader or blend mode');
    }
    const material = Object.freeze({ name, shader, blend });
    this.#materials.set(name, material);
    ++this.version;
    return material;
  }

  lookup(name) {
    const value = this.#materials.get(name);
    if (!value) throw new Error('Unknown material ' + name);
    return value;
  }

  prepare() {
    const side = this.atlasSize;
    if (!side) return;
    const { world, device } = this.engine;
    const candidates = [];
    for (const id of world.query(Texture)) {
      const { pixels, state, refs } = world.get(id, Texture);
      if (state === 'ready' && refs && !pixels.renderTarget && pixels.width + 2 <= side &&
          pixels.height + 2 <= side) candidates.push(id);
    }
    const rev = candidates.join('/');
    if (rev === this.#revision) return;
    const regions = new Map();
    let x = 1, y = 1, row = 0;
    const data = candidates.length ? new Uint8Array(side * side * 4) : null;
    for (const id of candidates) {
      const { pixels } = world.get(id, Texture), w = pixels.width, h = pixels.height;
      if (x + w >= side) { x = 1; y += row + 2; row = 0; }
      if (y + h >= side || !blit(pixels, data, side, x, y)) continue;
      regions.set(id, { x: x / side, y: y / side, w: w / side, h: h / side });
      x += w + 2;
      row = Math.max(row, h);
    }
    const page = regions.size ? device.createTexture({ width: side, height: side, data }) : null;
    if (this.#page) device.destroyTexture(this.#page);
    this.#page = page;
    this.#atlas = regions;
    this.atlasUploadBytes = this.atlasBytes = page ? data.byteLength : 0;
    this.#revision = rev;
  }

  binding(texture, gpu) {
    const region = this.#atlas.get(texture);
    return region ? { key: 'atlas', gpu: this.#page, region } : { key: texture, gpu };
  }

  reset() {
    this.#page = null;
    this.#revision = '';
    this.#atlas.clear();
    this.atlasBytes = this.atlasUploadBytes = 0;
  }

  dispose() {
    if (this.#page) this.engine.device.destroyTexture(this.#page);
    this.reset();
  }
}

export function orderPasses(views, world) {
  const writers = new Map(), ordered = [], done = new Set(), visiting = new Set();
  for (const view of views) {
    if (!view.target) continue;
    if (writers.has(view.target)) throw new Error('Multiple writers for render target ' + view.target);
    const target = world.get(view.target, Texture);
    if (!target?.source?.renderTarget || !target.gpu) throw new Error('Render target unavailable');
    view.targetGPU = target.gpu;
    writers.set(view.target, view);
  }
  function visit(view) {
    if (done.has(view)) return;
    if (visiting.has(view)) throw new Error('Render pass cycle at camera ' + view.id + ' target ' + view.target);
    visiting.add(view);
    for (const texture of view.reads) if (writers.has(texture)) visit(writers.get(texture));
    visiting.delete(view);
    done.add(view);
    ordered.push(view);
  }
  for (const view of views) visit(view);
  return ordered;
}
