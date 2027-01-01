// Executed in a fresh Chromium page for each case. No engine code is patched on disk.
export function installProbe({ manifest, fixture, sources }) {
  const canvas = document.querySelector('#GameCanvas');
  const frames = [];
  const textures = new Set();
  let current, actions;
  const frame = () => current;
  const next = index => {
    actions = fixture.frames[index];
    current = {
      frame: index + manifest.clock.firstFrame, dt: null, callbacks: [], events: [],
      nodes: {}, visible: [], batches: [], indices: [], pixels: {}, resources: {},
      native: { phases: [], draws: [] }
    };
  };
  next(0);

  // Record actual WebGL draws. Offsets and live device handles are diagnostic:
  // built-in textures, font caches and index buffer layouts differ by backend.
  const proto = WebGLRenderingContext.prototype;
  for (const method of ['createTexture', 'deleteTexture', 'drawElements', 'drawArrays']) {
    const call = proto[method];
    proto[method] = function (...args) {
      const result = call.apply(this, args);
      if (this.canvas !== canvas) return result;
      if (method === 'createTexture' && result) textures.add(result);
      if (method === 'deleteTexture') textures.delete(args[0]);
      if (method === 'drawElements') current.native.draws.push({ method, count: args[1], offset: args[3] });
      if (method === 'drawArrays') current.native.draws.push({ method, count: args[2], offset: args[1] });
      return result;
    };
  }

  function input(adapter) {
    current.events.push('update');
    for (const action of actions) {
      const { path, op } = action;
      if (op === 'instantiate') adapter.instantiate(action);
      else if (op === 'destroy') adapter.destroy(path);
      else if (op === 'pose') adapter.pose(action);
      else if (op === 'opacity') adapter.opacity(action);
      else if (op === 'z') adapter.z(action);
      else throw new Error('Unknown fixture operation ' + op);
      current.events.push(op + ' ' + path);
      if (op === 'destroy') current.events.push('aliveAfterRequest=' + adapter.alive(path));
    }
  }

  function finish(gl, records) {
    if (!(gl instanceof WebGLRenderingContext) || gl.canvas !== canvas ||
        gl.drawingBufferWidth !== manifest.canvas.width || gl.drawingBufferHeight !== manifest.canvas.height) {
      throw new Error('Expected WebGL 1 on the fixture canvas, got ' +
        [gl?.constructor?.name, gl?.drawingBufferWidth, gl?.drawingBufferHeight].join(' '));
    }
    const used = new Set();
    let labels = 0, images = 0;
    for (const { path, matrix, text, texture } of records) {
      if (current.nodes[path]) throw new Error('Duplicate path ' + path);
      if (matrix.length !== 6 || !matrix.every(Number.isFinite)) throw new Error('Bad matrix ' + path);
      const node = { matrix: matrix.map(v => +v.toFixed(8)) };
      if (text !== undefined) { node.text = text; ++labels; }
      if (texture != null) { used.add(texture); ++images; }
      current.nodes[path] = node;
    }
    current.resources = { nodes: records.length, images, labels, referencedImages: used.size };
    if (!current.nodes[manifest.camera.path] || current.nodes[manifest.camera.path].matrix.slice(4)
      .some((v, i) => Math.abs(v - manifest.camera.center[i]) > manifest.tolerance.matrix)) {
      throw new Error('Expected a centered camera at ' + manifest.camera.path);
    }
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    if (!info || !gl.getParameter(info.UNMASKED_RENDERER_WEBGL).includes('SwiftShader')) {
      throw new Error('Expected the SwiftShader backend');
    }
    current.native.liveGLTextures = textures.size;
    current.indices = current.native.draws.map(d => d.count);
    for (const [key, [x, y]] of Object.entries(fixture.pixels)) {
      const value = new Uint8Array(4);
      gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, value);
      current.pixels[key] = Array.from(value);
    }
    const error = gl.getError();
    if (error) throw new Error('WebGL error ' + error);
    if (current.indices.length !== current.batches.length ||
        current.batches.reduce((a, b) => a + b, 0) !== current.visible.length) {
      throw new Error('Missing batch measurements: ' + JSON.stringify(current));
    }
    if (!Number.isFinite(current.dt) || Math.abs(current.dt - 1 / manifest.clock.fps) > manifest.tolerance.dt) {
      throw new Error('Unexpected frame dt ' + current.dt);
    }
    current.dt = +current.dt.toFixed(10);
    frames.push(current);
  }

  const split = path => [path.slice(0, path.lastIndexOf('/')), path.slice(path.lastIndexOf('/') + 1)];
  const pixelData = key => new Uint8Array(Array(4).fill(manifest.textures[key]).flat());
  window.m0 = { manifest, fixture, sources, frames, frame, input, finish, next, split, pixelData, canvas };
}
