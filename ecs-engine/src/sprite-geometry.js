// Coordinates in an unrotated frame, measured from the lower left. Each
// vertex is [localU, localV, textureU, textureV] before atlas remapping.
const box = (l, b, r, t, u = 0, v = 0, w = 1, h = 1) =>
  [[l, b, u, v], [r, b, w, v], [l, t, u, h], [r, t, w, h]];
export const unit = box(0, 0, 1, 1);
const full = [unit];
const clamp = x => Math.min(1, Math.max(0, x));

function axis(size, source, low, high) {
  const borders = low + high;
  const fit = borders > 0 ? Math.min(1, size / borders) : 1;
  const trim = borders > 0 ? Math.min(1, source / borders) : 1;
  return [[0, 0], [low * fit / size, low * trim / source],
    [1 - high * fit / size, 1 - high * trim / source], [1, 1]];
}

function radial(s, width, height, start, range) {
  if (range >= 1) return full;
  const cx = clamp(s.centerX), cy = clamp(s.centerY), tau = Math.PI * 2;
  const angle = (start % 1 + 1) % 1 * tau, end = angle + range * tau;
  const points = [angle, end];
  for (const [x, y] of unit) {
    let a = Math.atan2((y - cy) * height, (x - cx) * width);
    while (a < angle) a += tau;
    if (a > angle && a < end) points.push(a);
  }
  const hit = a => {
    const x = Math.cos(a) / width, y = Math.sin(a) / height;
    const axis = (p, d) => Math.abs(d) < 1e-12 ? Infinity : (d > 0 ? 1 - p : -p) / d;
    const distance = Math.min(axis(cx, x), axis(cy, y));
    const u = clamp(cx + x * distance), v = clamp(cy + y * distance);
    return [u, v, u, v];
  };
  const rays = points.sort((a, b) => a - b).map(hit);
  // Encode each fan triangle with a degenerate second triangle so the same
  // immutable quad index buffer handles all sprite modes.
  return rays.slice(1).map((point, i) => [[cx, cy, cx, cy], rays[i], point, point]);
}

export function spriteParts(s, rect, pixels) {
  const width = rect.width, height = rect.height;
  if (width <= 0 || height <= 0) return [];
  const w = s.frameWidth || pixels?.width || width, h = s.frameHeight || pixels?.height || height;
  if (w <= 0 || h <= 0) throw new Error('Invalid sprite frame size');
  if (s.mode === 'simple') {
    if (s.trimmed) return full;
    const rw = s.rawWidth || w, rh = s.rawHeight || h;
    const l = (s.offsetX + (rw - w) / 2) / rw, b = (s.offsetY + (rh - h) / 2) / rh;
    return [box(l, b, l + w / rw, b + h / rh)];
  }
  if (s.mode === 'filled') {
    const start = s.fillStart + Math.min(s.fillRange, 0), range = Math.abs(s.fillRange);
    if (!range) return [];
    if (s.fillType === 2) return radial(s, width, height, start, range);
    const a = clamp(start), b = clamp(start + range);
    if (a === b) return [];
    return [s.fillType === 1 ? box(0, a, 1, b, 0, a, 1, b) : box(a, 0, b, 1, a, 0, b, 1)];
  }
  const parts = [];
  if (s.mode === 'sliced') {
    const xs = axis(width, w, s.left, s.right), ys = axis(height, h, s.bottom, s.top);
    for (let y = 0; y < 3; ++y) for (let x = 0; x < 3; ++x) {
      const [l, u] = xs[x], [r, u1] = xs[x + 1], [b, v] = ys[y], [t, v1] = ys[y + 1];
      parts.push(box(l, b, r, t, u, v, u1, v1));
    }
  } else if (s.mode === 'tiled') {
    const columns = Math.ceil(width / w), rows = Math.ceil(height / h);
    if (columns * rows > 65536) throw new RangeError('Too many sprite tiles');
    for (let j = 0; j < rows; ++j) for (let i = 0; i < columns; ++i) {
      const x = w * i, y = h * j;
      parts.push(box(x / width, y / height, clamp((x + w) / width), clamp((y + h) / height),
        0, 0, clamp((width - x) / w), clamp((height - y) / h)));
    }
  } else throw new Error('Unknown sprite mode ' + s.mode);
  return parts;
}

export function textureUV(s, u, v, region, flip) {
  const x = s.u0 + (s.u1 - s.u0) * (s.rotated ? v : u);
  const y = s.v0 + (s.v1 - s.v0) * (s.rotated ? u : 1 - v);
  if (region) return [region.x + x * region.w, region.y + y * region.h];
  return [x, flip ? 1 - y : y];
}
