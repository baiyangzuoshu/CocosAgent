import { GameLoop } from './core/GameLoop.js';
import { Device } from './webgl/Device.js';
import { Triangle } from './demo/Triangle.js';

const canvas = document.querySelector<HTMLCanvasElement>('#game');
const status = document.querySelector<HTMLElement>('#status');
if (!canvas || !status) throw new Error('缺少画布或状态面板');

function showError(error: unknown): void {
  status!.textContent = error instanceof Error ? error.message : String(error);
  console.error(error);
}

try {
  const device = new Device(canvas);
  let triangle: Triangle | null = new Triangle(device);
  let elapsed = 0;
  let frames = 0;
  const loop = new GameLoop((dt) => {
    if (!triangle) return;
    device.beginFrame();
    triangle.draw(dt);
    elapsed += dt;
    frames++;
    if (elapsed >= 0.5) {
      status.textContent = `WebGL 2\nFPS: ${(frames / elapsed).toFixed(0)}\nDraw calls: ${device.drawCalls}`;
      elapsed = 0;
      frames = 0;
    }
  });

  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    loop.stop();
    triangle = null;
    status.textContent = 'WebGL 上下文已丢失，等待恢复…';
  });
  canvas.addEventListener('webglcontextrestored', () => {
    try {
      triangle = new Triangle(device);
      elapsed = 0;
      frames = 0;
      loop.start();
    } catch (error) { showError(error); }
  });
  document.addEventListener('visibilitychange', () => loop.resetClock());
  loop.start();
} catch (error) {
  showError(error);
}
