export class IndexBuffer {
  private readonly buffer: WebGLBuffer;
  readonly count: number;
  readonly type: number;

  constructor(private readonly gl: WebGL2RenderingContext, data: Uint16Array | Uint32Array) {
    const buffer = gl.createBuffer();
    if (!buffer) throw new Error('无法创建索引缓冲');
    this.buffer = buffer;
    this.count = data.length;
    this.type = data instanceof Uint16Array ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT;
    // 在默认 VAO 上上传，随后由 bind 将索引缓冲关联到目标 VAO。
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null);
  }

  bind(): void { this.gl.bindBuffer(this.gl.ELEMENT_ARRAY_BUFFER, this.buffer); }
  dispose(): void { this.gl.deleteBuffer(this.buffer); }
}
