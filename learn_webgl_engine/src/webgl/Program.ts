function compileShader(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('无法创建 Shader');
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const message = gl.getShaderInfoLog(shader) ?? '未知错误';
    gl.deleteShader(shader);
    throw new Error(`Shader 编译失败：${message}`);
  }
  return shader;
}

export class Program {
  readonly handle: WebGLProgram;

  constructor(private readonly gl: WebGL2RenderingContext, vertex: string, fragment: string) {
    const vs = compileShader(gl, gl.VERTEX_SHADER, vertex);
    let fs: WebGLShader | null = null;
    let program: WebGLProgram | null = null;
    try {
      fs = compileShader(gl, gl.FRAGMENT_SHADER, fragment);
      program = gl.createProgram();
      if (!program) throw new Error('无法创建 Program');
      gl.attachShader(program, vs);
      gl.attachShader(program, fs);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        throw new Error(`Program 链接失败：${gl.getProgramInfoLog(program) ?? '未知错误'}`);
      }
      this.handle = program;
    } catch (error) {
      if (program) gl.deleteProgram(program);
      throw error;
    } finally {
      gl.deleteShader(vs);
      if (fs) gl.deleteShader(fs);
    }
  }

  uniform(name: string): WebGLUniformLocation {
    const location = this.gl.getUniformLocation(this.handle, name);
    if (location === null) throw new Error(`找不到 uniform ${name}`);
    return location;
  }

  use(): void { this.gl.useProgram(this.handle); }
  dispose(): void { this.gl.deleteProgram(this.handle); }
}
