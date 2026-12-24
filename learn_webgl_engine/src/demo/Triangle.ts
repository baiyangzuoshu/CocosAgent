import { Device } from '../webgl/Device.js';
import { Program } from '../webgl/Program.js';
import { VertexBuffer } from '../webgl/VertexBuffer.js';
import { IndexBuffer } from '../webgl/IndexBuffer.js';

const vertexSource = `#version 300 es
layout(location = 0) in vec2 a_position;
layout(location = 1) in vec3 a_color;
uniform float u_angle;
uniform float u_aspect;
out vec3 v_color;
void main() {
  float c = cos(u_angle), s = sin(u_angle);
  vec2 p = mat2(c, s, -s, c) * a_position;
  gl_Position = vec4(p.x / u_aspect, p.y, 0.0, 1.0);
  v_color = a_color;
}`;

const fragmentSource = `#version 300 es
precision mediump float;
in vec3 v_color;
out vec4 out_color;
void main() {
  out_color = vec4(v_color, 1.0);
}`;

export class Triangle {
  private readonly program: Program;
  private readonly vertices: VertexBuffer;
  private readonly indices: IndexBuffer;
  private readonly angleLocation: WebGLUniformLocation;
  private readonly aspectLocation: WebGLUniformLocation;
  private angle = 0;

  constructor(private readonly device: Device) {
    const gl = device.gl;
    const program = new Program(gl, vertexSource, fragmentSource);
    let vertices: VertexBuffer | null = null;
    let indices: IndexBuffer | null = null;
    try {
      this.angleLocation = program.uniform('u_angle');
      this.aspectLocation = program.uniform('u_aspect');
      vertices = new VertexBuffer(gl, new Float32Array([
         0.0,  0.65, 1.0, 0.3, 0.3,
        -0.6, -0.45, 0.2, 1.0, 0.5,
         0.6, -0.45, 0.3, 0.5, 1.0,
      ]), 5 * 4, [
        { location: 0, size: 2, offset: 0 },
        { location: 1, size: 3, offset: 2 * 4 },
      ]);
      indices = new IndexBuffer(gl, new Uint16Array([0, 1, 2]));
      vertices.bind();
      indices.bind();
      gl.bindVertexArray(null);
      this.program = program;
      this.vertices = vertices;
      this.indices = indices;
    } catch (error) {
      indices?.dispose();
      vertices?.dispose();
      program.dispose();
      throw error;
    }
  }

  draw(dt: number): void {
    const gl = this.device.gl;
    this.angle = (this.angle + dt * 0.8) % (Math.PI * 2);
    this.program.use();
    gl.uniform1f(this.angleLocation, this.angle);
    gl.uniform1f(this.aspectLocation, this.device.aspect);
    this.vertices.bind();
    this.device.drawIndexed(this.indices.count, this.indices.type);
    gl.bindVertexArray(null);
  }

  dispose(): void {
    this.vertices.dispose();
    this.indices.dispose();
    this.program.dispose();
  }
}
