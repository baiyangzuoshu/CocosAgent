import { Label } from './ui.js';

const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
const split = text => segmenter ? Array.from(segmenter.segment(text), s => s.segment) : Array.from(text);

export function breakLines(text, width, wrap, measure) {
  const lines = [];
  for (const paragraph of text.split(/\r?\n/)) {
    let chars = [], size = 0;
    for (const char of split(paragraph)) {
      const span = measure(char);
      if (wrap && chars.length && size + span > width) {
        lines.push({ chars, size });
        chars = [];
        size = 0;
      }
      chars.push(char);
      size += span;
    }
    lines.push({ chars, size });
  }
  return lines;
}

export class TextCache {
  #glyphs = new Map();
  #users = new Map();
  #fonts = new Set();
  #version = new Map();
  #engine;
  hits = 0;
  misses = 0;
  rasterizations = 0;
  layouts = 0;

  constructor(engine) { this.#engine = engine; }

  get glyphs() { return this.#glyphs.size; }
  version(font) { return this.#version.get(font) ?? 0; }

  async loadFont(font, source) {
    const face = await new FontFace(font, source).load();
    if (this.#engine.disposed) return;
    document.fonts.add(face);
    this.#fonts.add(face);
    this.#version.set(font, this.version(font) + 1);
    const pool = this.#engine.world.pool(Label);
    for (let i = 0; i < pool.size; ++i) if (pool.data.font[i] === font) pool.touch(i);
    return face;
  }

  #glyph(char, font, size, lineHeight, used) {
    const key = JSON.stringify([font, this.version(font), size, lineHeight, char]);
    const existing = this.#glyphs.get(key);
    used.add(key);
    if (existing) { ++this.hits; return existing; }
    ++this.misses;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const style = size + 'px ' + font;
    ctx.font = style;
    const width = ctx.measureText(char).width;
    canvas.width = Math.ceil(width + 4);
    canvas.height = Math.ceil(lineHeight + 4);
    ctx.font = style;
    ctx.fillStyle = '#fff';
    ctx.textBaseline = 'middle';
    ctx.fillText(char, 2, 2 + lineHeight / 2);
    const item = { canvas, width, users: 0 };
    this.#glyphs.set(key, item);
    return item;
  }

  compose(id, text, width, height, size, font, lineHeight, wrap, align) {
    ++this.layouts;
    const used = new Set(), items = new Map();
    const lines = breakLines(text, width, wrap, char => {
      const glyph = this.#glyph(char, font, size, lineHeight, used);
      items.set(char, glyph);
      return glyph.width;
    });
    for (const key of used) ++this.#glyphs.get(key).users;
    this.forget(id);
    this.#users.set(id, used);
    return () => {
      ++this.rasterizations;
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(width);
      canvas.height = Math.ceil(height);
      const ctx = canvas.getContext('2d');
      let y = Math.max(0, (height - lines.length * lineHeight) / 2);
      for (const line of lines) {
        let x = align === 'left' ? 0 : (width - line.size) / (align === 'right' ? 1 : 2);
        for (const char of line.chars) {
          const glyph = items.get(char);
          ctx.drawImage(glyph.canvas, Math.round(x) - 2, Math.round(y) - 2);
          x += glyph.width;
        }
        y += lineHeight;
      }
      return canvas;
    };
  }

  forget(id) {
    const used = this.#users.get(id);
    if (!used) return;
    for (const key of used) if (!--this.#glyphs.get(key).users) this.#glyphs.delete(key);
    this.#users.delete(id);
  }

  sweep(world) {
    for (const id of this.#users.keys()) if (!world.has(id, Label)) this.forget(id);
  }

  dispose() {
    for (const face of this.#fonts) document.fonts.delete(face);
    this.#fonts.clear();
    this.#users.clear();
    this.#glyphs.clear();
  }
}
