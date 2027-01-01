import { FLOATS, MAX_BATCH } from './render.js';

// Runs exactly the same CPU stages in tests or on a server.
export class HeadlessDevice {
  createTexture(pixels) { return { pixels }; }
  destroyTexture() {}
  upload() {}
  submit(frame) { return frame.views.reduce((n, view) => n + view.batches.length, 0); }
  dispose() {}
}

const VS = [
  'attribute vec2 aPosition;',
  'attribute vec2 aUV;',
  'attribute vec4 aColor;',
  'attribute float aSlot;',
  'varying float slot;',
  'uniform mat3 uView;',
  'varying vec2 uv;',
  'varying vec4 tint;',
  'void main() {',
  '  gl_Position = vec4((uView * vec3(aPosition, 1.0)).xy, 0.0, 1.0);',
  '  uv = aUV; tint = aColor; slot = aSlot;',
  '}'
].join('\n');
const FS = [
  'precision mediump float;',
  'varying vec2 uv;',
  'varying vec4 tint;',
  'varying float slot;',
  'uniform sampler2D tex0, tex1, tex2, tex3;',
  'uniform int mode;',
  'void main() {',
  '  if (mode == 3) { gl_FragColor = vec4(1.0); return; }',
  '  vec4 c;',
  '  if (slot < 0.5) c = texture2D(tex0, uv);',
  '  else if (slot < 1.5) c = texture2D(tex1, uv);',
  '  else if (slot < 2.5) c = texture2D(tex2, uv);',
  '  else c = texture2D(tex3, uv);',
  '  c *= tint;',
  '  if (mode == 1) c.rgb = vec3(dot(c.rgb, vec3(0.299, 0.587, 0.114)));',
  '  if (mode == 2) c.rgb = 1.0 - c.rgb;',
  '  gl_FragColor = c;',
  '}'
].join('\n');

function link(gl) {
  const program = gl.createProgram();
  try {
    for (const [type, source] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    return program;
  } catch (err) {
    gl.deleteProgram(program);
    throw err;
  }
}

export class WebGLDevice {
  constructor(canvas) {
    this.gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: true });
    if (!this.gl) throw new Error('WebGL unavailable');
    this.init();
  }

  init() {
    const gl = this.gl;
    this.program = link(gl);
    this.targets = new Map();
    gl.useProgram(this.program);
    this.mode = gl.getUniformLocation(this.program, 'mode');
    for (let i = 0; i < 4; ++i) gl.uniform1i(gl.getUniformLocation(this.program, 'tex' + i), i);
    this.attributes = ['aPosition', 'aUV', 'aColor', 'aSlot'].map(k => gl.getAttribLocation(this.program, k));
    this.view = gl.getUniformLocation(this.program, 'uView');
    this.vbo = gl.createBuffer();
    this.ibo = gl.createBuffer();
    const indices = new Uint16Array(MAX_BATCH * 6);
    for (let i = 0; i < MAX_BATCH; ++i) {
      const v = i * 4, n = i * 6;
      indices[n] = v; indices[n + 1] = v + 1; indices[n + 2] = v + 2;
      indices[n + 3] = v + 1; indices[n + 4] = v + 3; indices[n + 5] = v + 2;
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
    this.capacity = 0;
  }

  createTexture(pixels) {
    const gl = this.gl;
    const handle = gl.createTexture();
    if (!handle) throw new Error('Texture allocation failed');
    try {
      gl.bindTexture(gl.TEXTURE_2D, handle);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      if (pixels.renderTarget) {
        const { width, height } = pixels, buffer = gl.createFramebuffer(), stencil = gl.createRenderbuffer();
        this.targets.set(handle, { buffer, stencil, width, height });
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, handle, 0);
        gl.bindRenderbuffer(gl.RENDERBUFFER, stencil);
        gl.renderbufferStorage(gl.RENDERBUFFER, gl.STENCIL_INDEX8, width, height);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.STENCIL_ATTACHMENT, gl.RENDERBUFFER, stencil);
        const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
        gl.bindRenderbuffer(gl.RENDERBUFFER, null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        if (status !== gl.FRAMEBUFFER_COMPLETE) throw new Error('Incomplete framebuffer ' + status);
      } else if (pixels.data instanceof Uint8Array) {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, pixels.width, pixels.height,
          0, gl.RGBA, gl.UNSIGNED_BYTE, pixels.data);
      } else {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      }
      for (const wrap of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) {
        gl.texParameteri(gl.TEXTURE_2D, wrap, gl.CLAMP_TO_EDGE);
      }
      for (const filter of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) {
        gl.texParameteri(gl.TEXTURE_2D, filter, gl.LINEAR);
      }
      return handle;
    } catch (err) {
      this.destroyTexture(handle);
      throw err;
    }
  }

  destroyTexture(handle) {
    const gl = this.gl, target = this.targets.get(handle);
    if (target) {
      gl.deleteFramebuffer(target.buffer);
      gl.deleteRenderbuffer(target.stencil);
      this.targets.delete(handle);
    }
    gl.deleteTexture(handle);
  }

  upload(frame) {
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    if (this.capacity < frame.vertices.byteLength) {
      this.capacity = frame.vertices.byteLength;
      gl.bufferData(gl.ARRAY_BUFFER, this.capacity, gl.DYNAMIC_DRAW);
    }
    for (const { offset, bytes } of frame.ranges) {
      gl.bufferSubData(gl.ARRAY_BUFFER, offset, frame.vertices.subarray(offset / 4, (offset + bytes) / 4));
    }
  }

  submit(frame) {
    const gl = this.gl, [pos, uv, color, slot] = this.attributes;
    gl.useProgram(this.program);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo);
    for (const loc of [pos, uv, color]) gl.enableVertexAttribArray(loc);
    if (frame.stride > FLOATS) gl.enableVertexAttribArray(slot);
    else { gl.disableVertexAttribArray(slot); gl.vertexAttrib1f(slot, 0); }
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.STENCIL_TEST);
    gl.disable(gl.SCISSOR_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.colorMask(true, true, true, true);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.SCISSOR_TEST);
    let calls = 0;
    for (const view of frame.views) {
      const target = this.targets.get(view.targetGPU);
      gl.bindFramebuffer(gl.FRAMEBUFFER, target?.buffer ?? null);
      const w = target?.width ?? gl.drawingBufferWidth, h = target?.height ?? gl.drawingBufferHeight;
      const x = Math.round(view.x * w), y = Math.round(view.y * h);
      const width = Math.round(view.width * w), height = Math.round(view.height * h);
      gl.viewport(x, y, width, height);
      gl.scissor(x, y, width, height);
      gl.stencilMask(255);
      gl.clearStencil(0);
      const c = view.background;
      gl.clearColor((c >> 16 & 255) / 255, (c >> 8 & 255) / 255, (c & 255) / 255, 1);
      gl.clear(gl.STENCIL_BUFFER_BIT | (view.clear ? gl.COLOR_BUFFER_BIT : 0));
      gl.uniformMatrix3fv(this.view, false, view.matrix);
      for (const batch of view.batches) {
        const stride = frame.stride * 4, base = batch.first * 4 * stride;
        gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, stride, base);
        gl.vertexAttribPointer(uv, 2, gl.FLOAT, false, stride, base + 8);
        gl.vertexAttribPointer(color, 4, gl.FLOAT, false, stride, base + 16);
        if (frame.stride > FLOATS) gl.vertexAttribPointer(slot, 1, gl.FLOAT, false, stride, base + 32);
        const draw = batch.kind === 'draw';
        gl.colorMask(draw, draw, draw, draw);
        if (!draw || batch.depth) {
          gl.enable(gl.STENCIL_TEST);
          gl.stencilFunc(gl.EQUAL, batch.depth, 255);
          gl.stencilOp(gl.KEEP, gl.KEEP, draw ? gl.KEEP : batch.kind === 'mask-in' ? gl.INCR : gl.DECR);
        } else gl.disable(gl.STENCIL_TEST);
        if (batch.blend === 'opaque') gl.disable(gl.BLEND);
        else {
          gl.enable(gl.BLEND);
          gl.blendFunc(gl.SRC_ALPHA, batch.blend === 'add' ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA);
        }
        gl.uniform1i(this.mode, !draw ? 3 : batch.material.shader === 'gray' ? 1 : batch.material.shader === 'invert' ? 2 : 0);
        for (let i = 0; i < 4; ++i) {
          gl.activeTexture(gl.TEXTURE0 + i);
          gl.bindTexture(gl.TEXTURE_2D, batch.bindings[i] ?? batch.gpu);
        }
        gl.drawElements(gl.TRIANGLES, batch.count * 6, gl.UNSIGNED_SHORT, 0);
        ++calls;
      }
      gl.colorMask(true, true, true, true);
    }
    gl.activeTexture(gl.TEXTURE0);
    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.STENCIL_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return calls;
  }

  dispose() {
    const gl = this.gl;
    for (const handle of this.targets.keys()) this.destroyTexture(handle);
    gl.deleteBuffer(this.vbo);
    gl.deleteBuffer(this.ibo);
    gl.deleteProgram(this.program);
  }
}
