import { orderPasses } from './renderer.js';
import { spriteParts, textureUV, unit } from './sprite-geometry.js';
import { Camera, Mask, Rect, Hierarchy, Inherited, Quad, Sprite, Transform, contains } from './scene.js';
import { Texture } from './assets.js';

export const MAX_BATCH = 16383; // four vertices per quad, reserve UInt16 index 0xffff
export const FLOATS = 8; // xy, uv, rgba

export class RenderFrame {
  views = [];
  passes = [];
  stride = FLOATS;
  ranges = [];
  slots = [];
  forceUpload = true;
  vertices = new Float32Array(256 * 4 * FLOATS);
  count = 0;
  revision = '';
  dirty = true;
  batchKey = '';
  batches = [];
  reusedBatches = false;

  reserve(quads) {
    const capacity = quads * 4 * this.stride;
    if (this.vertices.length >= capacity) return;
    let n = this.vertices.length;
    while (n < capacity) n *= 2;
    const previous = this.vertices;
    this.vertices = new Float32Array(n);
    this.vertices.set(previous);
    this.forceUpload = true;
  }
}

export function prepareViews({ world, width, height, frame, tree, renderer, viewport }) {
  frame.ranges = [];
  frame.changes = emptyChanges();
  frame.reusedBatches = false;
  renderer.atlasUploadBytes = 0;
  const version = [width, height, tree.version, renderer.version, renderer.textureSlots, renderer.atlasSize,
    ...[Transform, Mask, Inherited, Camera, Quad, Sprite, Texture].map(type => world.pool(type).version)].join('/');
  frame.dirty = version !== frame.revision;
  if (!frame.dirty) return;
  frame.revision = version;
  const previous = frame.views;
  frame.views = [];
  for (const id of world.query(Camera, Transform, Inherited)) {
    if (!world.get(id, Inherited).active) continue;
    const c = world.get(id, Camera), t = world.get(id, Transform);
    if (!(c.zoom > 0 && c.width > 0 && c.height > 0)) continue;
    const determinant = t.a * t.d - t.b * t.c;
    if (Math.abs(determinant) < 1e-10) continue;
    // Invert the camera's affine transform and map its viewport to clip space.
    const target = c.target && world.get(c.target, Texture)?.source;
    const kx = 2 * c.zoom / ((target?.width || viewport.width) * c.width * determinant);
    const ky = 2 * c.zoom / ((target?.height || viewport.height) * c.height * determinant);
    if (!target) {
      c.x = viewport.x + c.x * viewport.w;
      c.y = viewport.y + c.y * viewport.h;
      c.width *= viewport.w;
      c.height *= viewport.h;
    }
    const a = kx * t.d, b = -ky * t.b, u = -kx * t.c, d = ky * t.a;
    const tx = -a * t.tx - u * t.ty, ty = -b * t.tx - d * t.ty;
    const matrix = new Float32Array([a, b, 0, u, d, 0, tx, ty, 1]);
    frame.views.push({ id, ...c, matrix, reads: new Set(), visible: [], batches: [], rejected: 0 });
  }
  frame.views.sort((a, b) => a.depth - b.depth);
  frame.changes.camera = frame.views.length !== previous.length || frame.views.some(v => {
    const old = previous.find(item => item.id === v.id);
    return !old || Object.keys(Camera.defaults).some(k => v[k] !== old[k]) ||
      v.matrix.some((value, i) => old.matrix[i] !== value);
  });
}

export function cull({ world, tree, frame, stats }) {
  const sprites = world.pool(Sprite), quads = world.pool(Quad), q = quads.data;
  const states = world.pool(Inherited), textures = world.pool(Texture);
  for (const view of frame.views) {
    if (frame.dirty) {
      const m = view.matrix;
      for (const id of tree.draw) {
        const s = sprites.row(id), i = quads.row(id), h = states.row(id);
        if (s < 0 || i < 0) continue;
        if (!states.data.active[h] || !states.data.alpha[h] || !(states.data.mask[h] & view.mask)) continue;
        const tex = textures.row(sprites.data.texture[s]);
        if (tex < 0 || textures.data.state[tex] !== 'ready') continue;
        const cx = (q.left[i] + q.right[i]) / 2, cy = (q.bottom[i] + q.top[i]) / 2;
        const rx = (q.right[i] - q.left[i]) / 2, ry = (q.top[i] - q.bottom[i]) / 2;
        if (Math.abs(m[0] * cx + m[3] * cy + m[6]) > 1 + Math.abs(m[0]) * rx + Math.abs(m[3]) * ry ||
            Math.abs(m[1] * cx + m[4] * cy + m[7]) > 1 + Math.abs(m[1]) * rx + Math.abs(m[4]) * ry) {
          ++view.rejected;
          continue;
        }
        view.visible.push(id);
        view.reads.add(sprites.data.texture[s]);
      }
    }
    stats.visible += view.visible.length;
    stats.culled += view.rejected;
  }
}

const emptyChanges = () => ({ geometry: 0, color: 0, uv: 0, material: 0, binding: 0, visible: false, camera: false });

function touch(frame, index) {
  const bytes = frame.stride * 16, last = frame.ranges.at(-1), offset = index * bytes;
  if (last && last.offset + last.bytes === offset) last.bytes += bytes;
  else frame.ranges.push({ offset, bytes });
}

function pack(frame, q, row, state, part, slot, index) {
  const { sprite, binding, alpha, flip, id, camera, kind, geometryRev, uvKey, shape } = state;
  const previous = frame.slots[index];
  const moved = !previous || previous.state.id !== id || previous.state.kind !== kind ||
    previous.state.camera !== camera || previous.part !== part;
  const old = previous?.state;
  const geometry = moved || old.geometryRev !== geometryRev || old.shape !== shape;
  const color = moved || old.sprite.color !== sprite.color || old.alpha !== alpha;
  const uv = moved || old.uvKey !== uvKey || old.shape !== shape || previous.slot !== slot;
  if (geometry) ++frame.changes.geometry;
  if (color) ++frame.changes.color;
  if (uv) ++frame.changes.uv;
  if (moved || old.sprite.material !== sprite.material || old.blend !== state.blend ||
      old.material !== state.material) ++frame.changes.material;
  if (moved || old.binding.key !== binding.key) ++frame.changes.binding;
  frame.slots[index] = { state, part, slot };
  if (!geometry && !color && !uv) return;
  const v = frame.vertices, rgb = sprite.color, points = state.parts[part];
  for (let i = 0; i < 4; ++i) {
    const o = (index * 4 + i) * frame.stride, [x, y, u, t] = points[i];
    if (geometry) {
      v[o] = q.x[row] + q.ux[row] * x + q.vx[row] * y;
      v[o + 1] = q.y[row] + q.uy[row] * x + q.vy[row] * y;
    }
    if (uv) {
      const [s0, t0] = textureUV(sprite, u, t, binding.region, flip);
      v[o + 2] = s0;
      v[o + 3] = t0;
      if (frame.stride > FLOATS) v[o + 8] = slot;
    }
    if (color) {
      v[o + 4] = ((rgb >>> 16) & 255) / 255;
      v[o + 5] = ((rgb >>> 8) & 255) / 255;
      v[o + 6] = (rgb & 255) / 255;
      v[o + 7] = alpha;
    }
  }
  touch(frame, index);
}

export function maskPath(world, id) {
  const pool = world.pool(Mask);
  if (!pool.size) return [];
  const path = [], links = world.pool(Hierarchy);
  while (id) {
    const i = pool.row(id);
    if (i >= 0 && pool.data.enabled[i]) path.push(id);
    id = links.data.parent[links.row(id)];
  }
  if (path.length > 255) throw new Error('Stencil stack overflow');
  return path.reverse();
}

export function inMasks(world, id, x, y) {
  const pool = world.pool(Quad);
  return maskPath(world, id).every(mask => contains(pool.data, pool.row(mask), x, y));
}

function reason(last, state, depth, limit) {
  if (!last) return 'view-start';
  if (state.kind !== 'draw') return state.kind;
  if (last.kind !== 'draw' || depth !== last.depth) return 'stencil';
  if (last.count >= MAX_BATCH) return 'index-limit';
  if (last.material !== state.material) return 'material';
  if (last.blend !== state.blend) return 'blend';
  if (last.mask !== state.mask) return 'layer-mask';
  if (last.keys.length >= limit && !last.keys.includes(state.binding.key)) return limit === 1 ? 'texture' : 'texture-limit';
}

// All parts of one sprite share a state and are adjacent even when they
// span several index buffers. Keep UVs, texture slots, masks and draw order.
function updateGeometry(frame, quads) {
  for (let i = 0; i < frame.views.length; ++i) frame.views[i].batches = frame.batches[i];
  for (let first = 0; first < frame.count;) {
    const { state } = frame.slots[first];
    const row = quads.row(state.id), count = state.parts.length;
    if (quads.changed[row] !== state.geometryRev) {
      const updated = { ...state, geometryRev: quads.changed[row] };
      for (let part = 0; part < count; ++part) {
        const index = first + part;
        pack(frame, quads.data, row, updated, part, frame.slots[index].slot, index);
      }
    }
    first += count;
  }
  frame.reusedBatches = true;
}

export function batch({ world, frame, renderer }) {
  if (!frame.dirty) return;
  const quads = world.pool(Quad), q = quads.data;
  const stride = FLOATS + Number(renderer.textureSlots > 1);
  if (stride !== frame.stride) {
    frame.stride = stride;
    frame.slots = [];
    frame.forceUpload = true;
  }
  renderer.prepare();
  frame.views = orderPasses(frame.views, world);
  const visibility = frame.views.map(v => v.id + ':' + v.visible.join(',')).join('/');
  frame.changes.visible = visibility !== frame.visibility;
  frame.visibility = visibility;
  // A pose edit can change culling. Decide only after sorting passes and
  // comparing the exact visible entity sequences, including generations.
  const key = [renderer.version, renderer.textureSlots, renderer.atlasSize, quads.structuralVersion,
    ...[Sprite, Texture, Rect, Inherited, Mask, Hierarchy, Camera].map(type => world.pool(type).version)].join('/');
  if (renderer.incremental && renderer.reuseBatches && !frame.forceUpload &&
      !frame.changes.visible && !frame.changes.camera && key === frame.batchKey) {
    updateGeometry(frame, quads);
    return;
  }
  frame.count = 0;
  frame.passes = [];
  for (const view of frame.views) {
    const stack = [];
    function append(id, kind, depth) {
      const draw = kind === 'draw', row = quads.row(id);
      const s = draw ? world.get(id, Sprite) : Sprite.defaults;
      const tex = draw && world.get(s.texture, Texture);
      const regionBinding = draw ? renderer.binding(s.texture, tex.gpu) : { key: 0, gpu: null };
      const r = regionBinding.region, flip = !!tex?.source?.renderTarget;
      const rect = world.get(id, Rect);
      const parts = draw ? spriteParts(s, rect, tex.pixels) : [unit];
      const inherited = world.get(id, Inherited);
      const material = renderer.lookup(s.material), blend = s.additive ? 'add' : material.blend;
      const shape = [s.mode, s.trimmed, s.frameWidth, s.frameHeight, s.rawWidth, s.rawHeight,
        s.offsetX, s.offsetY, s.left, s.right, s.top, s.bottom, s.fillType, s.fillStart, s.fillRange,
        s.centerX, s.centerY, rect.width, rect.height, tex?.pixels?.width, tex?.pixels?.height].join('/');
      const uvKey = [s.u0, s.v0, s.u1, s.v1, s.rotated, flip, r?.x, r?.y, r?.w, r?.h].join('/');
      const state = { id, camera: view.id, kind, binding: regionBinding, sprite: s, material, blend, flip,
        mask: inherited.mask, alpha: inherited.alpha, geometryRev: quads.changed[row], shape, uvKey, parts };
      frame.reserve(frame.count + parts.length);
      for (let part = 0; part < parts.length; ++part) {
        let last = view.batches.at(-1);
        const split = reason(last, state, depth, renderer.textureSlots);
        if (split) {
          last = { first: frame.count, count: 0, reason: split, kind, depth, material, blend,
            mask: state.mask, additive: Number(blend === 'add'), texture: s.texture, gpu: regionBinding.gpu,
            keys: [], bindings: [], textures: new Set() };
          view.batches.push(last);
        }
        if (draw) last.textures.add(s.texture);
        let slot = last.keys.indexOf(regionBinding.key);
        if (slot < 0) {
          slot = last.keys.push(regionBinding.key) - 1;
          last.bindings.push(regionBinding.gpu);
        }
        pack(frame, q, row, state, part, slot, frame.count++);
        ++last.count;
      }
    }
    function masks(next) {
      let shared = 0;
      while (shared < stack.length && stack[shared] === next[shared]) ++shared;
      while (stack.length > shared) {
        const depth = stack.length;
        append(stack.pop(), 'mask-out', depth);
      }
      for (const mask of next.slice(shared)) {
        append(mask, 'mask-in', stack.length);
        stack.push(mask);
      }
    }
    for (const id of view.visible) {
      masks(maskPath(world, id));
      append(id, 'draw', stack.length);
    }
    masks([]);
    frame.passes.push({ camera: view.id, reads: [...view.reads], writes: view.target || 'canvas',
      viewport: [view.x, view.y, view.width, view.height], clear: !!view.clear, background: view.background,
      order: frame.passes.length, draws: view.batches.length });
  }
  frame.slots.length = frame.count;
  frame.batchKey = key;
  frame.batches = frame.views.map(view => view.batches);
  if (!renderer.incremental || frame.forceUpload) {
    frame.ranges = frame.count ? [{ offset: 0, bytes: frame.count * frame.stride * 16 }] : [];
  }
}

// Coordinates are normalized with the origin at the lower left, like gl.viewport.
export function unproject(view, x, y) {
  const m = view.matrix;
  const u = 2 * (x - view.x) / view.width - 1 - m[6];
  const v = 2 * (y - view.y) / view.height - 1 - m[7];
  const det = m[0] * m[4] - m[1] * m[3];
  return { x: (m[4] * u - m[3] * v) / det, y: (m[0] * v - m[1] * u) / det };
}

export function pick({ world, frame }, x, y) {
  const pool = world.pool(Quad);
  for (let k = frame.views.length - 1; k >= 0; --k) {
    const view = frame.views[k];
    if (view.target) continue;
    if (x < view.x || x > view.x + view.width || y < view.y || y > view.y + view.height) continue;
    const p = unproject(view, x, y);
    for (let j = view.visible.length - 1; j >= 0; --j) {
      const id = view.visible[j], i = pool.row(id);
      if (i >= 0 && contains(pool.data, i, p.x, p.y) && inMasks(world, id, p.x, p.y)) return id;
    }
    if (view.clear) break;
  }
  return 0;
}
