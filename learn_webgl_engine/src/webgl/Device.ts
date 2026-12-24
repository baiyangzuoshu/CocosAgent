export class Device {
  readonly gl: WebGL2RenderingContext;
  drawCalls = 0;

  constructor(private readonly canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: true });
    if (!gl) throw new Error('当前浏览器无法创建 WebGL 2 上下文');
    this.gl = gl;
  }

  beginFrame(): void {
    const gl = this.gl;
    const ratio = window.devicePixelRatio || 1;
    const width = Math.max(1, Math.round(this.canvas.clientWidth * ratio));
    const height = Math.max(1, Math.round(this.canvas.clientHeight * ratio));
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.clearColor(0.063, 0.094, 0.153, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    this.drawCalls = 0;
  }

  drawIndexed(count: number, type: number): void {
    this.gl.drawElements(this.gl.TRIANGLES, count, type, 0);
    this.drawCalls++;
  }

  get aspect(): number { return this.gl.drawingBufferWidth / this.gl.drawingBufferHeight; }
}
