import { AnimationClip, Label, Local, Sprite } from './src/index.js';

// This is project code. The scanner and player have no sample asset paths.
function paint(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'));
  return canvas;
}

function sky(gallery) {
  return paint(960, 640, ctx => {
    const accent = gallery ? '#ffd595' : '#78f2d3';
    const wash = ctx.createRadialGradient(480, 246, 20, 480, 300, 600);
    wash.addColorStop(0, gallery ? '#4b3753' : '#184958');
    wash.addColorStop(1, '#0a1021');
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, 960, 640);
    let seed = 119;
    const rand = () => ((seed = seed * 16807 % 2147483647) / 2147483647);
    for (let i = 0; i < 115; ++i) {
      ctx.fillStyle = 'rgba(200,242,255,' + (0.1 + rand() * 0.5) + ')';
      ctx.fillRect(960 * rand(), 640 * rand(), 2, 2);
    }
    ctx.strokeStyle = accent;
    for (let i = 0; i < 3; ++i) {
      ctx.globalAlpha = 0.24 - i * 0.07;
      ctx.beginPath();
      ctx.ellipse(480, 242, 198 + i * 80, 100 + i * 28, gallery ? 0.23 : -0.23, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = accent;
    ctx.font = 'bold 20px monospace';
    ctx.fillText('ECS  /  2D', 42, 54);
    ctx.textAlign = 'right';
    ctx.fillText(gallery ? '02   /   02' : '01   /   02', 918, 54);
  });
}

export default function setup({ engine, scene, index, go }) {
  const gallery = index === 1, canvas = scene.nodes.get(2);
  const background = engine.node('Sky', canvas).setZ(-1).setSize(960, 640);
  if (!gallery) scene.nodes.get(5).setActive(false);
  background.sprite(engine.texture('sky-' + index, () => sky(gallery)));
  const icon = scene.nodes.get(gallery ? 5 : 8).setPosition(0, 78);
  const caption = scene.nodes.get(gallery ? 7 : 10).setPosition(0, -126);
  caption.setSize(820, 84).set(Label, { size: 54 });
  const travel = gallery ? 138 : 15;
  icon.play(new AnimationClip({ duration: 3, loop: true, tracks: [
    { field: gallery ? 'x' : 'y', keys: [
      { time: 0, value: gallery ? -travel : 78 - travel, ease: 'smooth' },
      { time: 1.5, value: gallery ? travel : 78 + travel, ease: 'smooth' },
      { time: 3, value: gallery ? -travel : 78 - travel }
    ] }
  ] }));
  const button = engine.node('Navigate', canvas).setSize(326, 80).setPosition(0, -230)
    .sprite(engine.texture('pill', () => paint(326, 80, ctx => {
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.roundRect(0, 0, 326, 80, 40);
      ctx.fill();
    })), { color: gallery ? 0xffd595 : 0x78f2d3 }).control('button');
  scene.prefabs[0].root.setParent(button).setPosition(0, 0).setSize(310, 60)
    .set(Label, { color: 0x101b30, size: 29, text: gallery ? '←   返回首页' : '进入画廊   →' });
  const base = button.read(Sprite).color;
  button.on('pointerdown', () => button.set(Sprite, { color: 0xffffff }));
  for (const type of ['pointerup', 'pointercancel']) button.on(type, () => button.set(Sprite, { color: base }));
  button.on('click', () => go(1 - index));
  button.setScale(0.92).tween(Local, { sx: 1, sy: 1 }, 0.22, 'outQuad');
}
