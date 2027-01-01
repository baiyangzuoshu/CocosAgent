// All artwork is drawn once into source textures. Frame rendering is WebGL only.
export function paint(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const c = canvas.getContext('2d');
  draw(c);
  return canvas;
}

function shape(c, color, path) {
  c.fillStyle = color;
  c.fill(new Path2D(path));
}

function circle(c, color, x, y, r) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
}

function rand(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function pine(c, x, y, height, color) {
  c.save();
  c.translate(x, y);
  c.scale(height / 100, height / 100);
  shape(c, color, 'M-2 3L-2 -13H-22L-11 -30L-19 -28L-9 -46L-15 -44L-7 -61L-11 -60L-4 -79L-7 -76L0 -104L8 -74L4 -77L14 -57L8 -60L16 -40L10 -44L19 -26L12 -28L23 -12H2V3Z');
  c.restore();
}

function ridge(c, seed, points, color, trees) {
  const random = rand(seed);
  const yAt = x => {
    const n = x * (points.length - 1) / 961;
    const k = Math.floor(n);
    return points[k] + (points[k + 1] - points[k]) * (n - k) + 4 * Math.sin(x / 19) + 2 * Math.cos(x / 7);
  };
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(0, 640);
  for (let x = 0; x <= 960; x += 3) c.lineTo(x, yAt(x) - random() * 4);
  c.lineTo(960, 640);
  c.fill();
  if (trees) for (let x = 0; x < 960; x += 1 + random() * trees * 0.12) {
    pine(c, x, yAt(x) + 4, (0.15 + random() * 0.85) * trees, color);
  }
}

function sky(c) {
  const random = rand(47);
  const g = c.createLinearGradient(0, 0, 0, 540);
  for (const [at, color] of [[0, '#293760'], [0.25, '#706193'], [0.46, '#d48291'],
    [0.67, '#ffb775'], [0.82, '#ffe19a'], [1, '#f99c71']]) g.addColorStop(at, color);
  c.fillStyle = g;
  c.fillRect(0, 0, 960, 640);
  for (let i = 0; i < 115; ++i) {
    const x = random() * 960, y = random() * 208;
    circle(c, 'rgba(255,240,201,.52)', x, y, random() + 0.3);
  }
  const flare = c.createRadialGradient(686, 290, 30, 686, 290, 335);
  flare.addColorStop(0, '#ffdb79a0'); flare.addColorStop(1, '#ffaa5300');
  circle(c, flare, 686, 290, 335);
  circle(c, '#fff2b8', 686, 290, 89);
  for (let i = 0; i < 12; ++i) {
    const x = random() * 1050 - 70, y = 90 + random() * 240;
    c.save();
    c.translate(x, y);
    const s = 0.5 + random();
    c.scale(s, s);
    shape(c, '#ffcca844', 'M-129 0L-76 -3Q-72 -12 -45 -11Q-10 -44 20 -13Q41 -18 55 -5L156 0Z');
    shape(c, '#ffda9e88', 'M-65 6H103L20 8Z');
    c.restore();
  }
  shape(c, '#ffdfa586', 'M436 314L644 309L802 316L773 319H498Z M575 332L725 328L946 333Z');
  ridge(c, 9, [315, 327, 365, 344, 390, 405, 410, 358, 383, 327, 380, 369, 325, 297, 335], '#cf7c82', 0);
  ridge(c, 81, [330, 379, 389, 412, 456, 409, 437, 382, 412, 386, 358, 376], '#9b6581', 0);
  ridge(c, 16, [390, 413, 449, 458, 476, 468, 440, 442, 421, 402, 379], '#73547c', 14);
  // Haze and a river reflecting the sunset.
  shape(c, '#ba8292', 'M210 465H770L930 622H39Z');
  for (let i = 0; i < 90; ++i) {
    const x = 380 + random() * 320, y = 468 + random() * 84;
    c.fillStyle = '#f7b28f92';
    c.fillRect(x, y, random() * 75, 0.6 + random());
  }
  for (let i = 0; i < 5; ++i) {
    c.save();
    c.translate(806 + i * 19, 175 + Math.sin(i) * 16 + i * 5);
    shape(c, '#4e425b', 'M-9 -3Q-3 -4 0 0Q5 -5 10 -3Q4 -2 0 3Q-5 -2 -9 -3Z');
    c.restore();
  }
  // A fixed grain layer keeps the sky free of visible gradient banding.
  const img = c.getImageData(0, 0, 960, 640);
  for (let i = 0; i < img.data.length; i += 4) {
    const d = (random() - 0.5) * 6;
    for (let k = i; k < i + 3; ++k) img.data[k] += d;
  }
  c.putImageData(img, 0, 0);
}

function forest(c) {
  ridge(c, 19, [393, 439, 455, 466, 507, 496, 535, 516, 490, 462, 452, 420], '#4c436e', 23);
  ridge(c, 27, [432, 455, 525, 537, 577, 559, 550, 508, 492, 448], '#302e56', 41);
  ridge(c, 43, [522, 505, 583, 632, 654, 607, 546, 570, 512], '#1a203f', 64);
  const random = rand(4);
  for (let i = 0; i < 20; ++i) {
    const x = random() * 142;
    pine(c, x, 613, random() * 130 + 95, '#1a203f');
    pine(c, 960 - x, 625, random() * 145 + 80, '#1a203f');
  }
  shape(c, '#121a34', 'M0 542L258 640H0ZM960 555L746 640H960Z');
  for (let i = 0; i < 14; ++i) {
    const x = random() * 85;
    pine(c, x, 640, 93 + random() * 140, '#121a34');
    pine(c, 960 - x, 640, 100 + random() * 150, '#121a34');
  }
}

const ink = '#342b46';
function plane(c) {
  c.scale(2, 2);
  // Landing gear, tail, glass canopy and metal cowling.
  shape(c, ink, 'M106 66L119 90H128L114 62M36 57L31 72H36L43 59Z');
  circle(c, ink, 121, 89, 9);
  circle(c, '#8fa6b6', 121, 89, 4);
  circle(c, ink, 33, 71, 4);
  shape(c, ink, 'M21 57L5 23L26 22L57 47L81 46Q101 9 131 27L145 41Q176 37 180 52Q183 66 149 73Q100 85 21 57Z');
  shape(c, '#85dde1', 'M88 47Q104 19 126 29L138 43Z');
  shape(c, '#dafbf1', 'M101 36Q110 25 123 30L110 43L98 44Z');
  shape(c, ink, 'M108 28L114 46H118L112 28Z');
  shape(c, '#f2643b', 'M24 54L11 26H25L50 49L154 42L162 69Q107 83 24 54Z');
  shape(c, '#ffb332', 'M24 54L154 42L162 58L71 64Z');
  shape(c, '#fff4cd', 'M24 54L157 44L158 50L33 57ZM15 34L30 32L36 38L18 40Z');
  shape(c, '#9d3743', 'M49 61Q125 78 162 60L161 68Q118 84 49 61Z');
  shape(c, '#47415a', 'M151 42Q181 36 177 56Q176 66 159 69Z');
  shape(c, '#b0b7bd', 'M154 43L164 42L170 66L161 68Z');
  shape(c, '#fff4cd', 'M159 44L165 43L167 49L161 50Z');
  shape(c, ink, 'M73 54L135 51L105 82L51 80ZM8 52L40 50L19 62H0Z');
  shape(c, '#ed6436', 'M79 57L126 54L104 78L60 77Z');
  shape(c, '#ffbf44', 'M79 57L126 54L117 63L72 64Z');
  shape(c, '#fff0ce', 'M76 60L85 61L70 77H62Z');
  circle(c, '#ffb332', 177, 52, 6);
}

function crystal(c) {
  const g = c.createRadialGradient(48, 48, 5, 48, 48, 48);
  g.addColorStop(0, '#ffeda9aa'); g.addColorStop(1, '#ffe98700');
  circle(c, g, 48, 48, 48);
  shape(c, '#fff7d4', 'M48 12L75 46L48 84L21 46Z');
  shape(c, '#157b85', 'M48 17L70 46L48 79L26 46Z');
  shape(c, '#25d2cb', 'M48 25L64 46L48 71L32 46Z');
  shape(c, '#bdfff0', 'M48 25L48 46H32ZM48 46H64L48 71Z');
  shape(c, 'white', 'M48 31L52 43L60 46L52 49L48 61L44 49L36 46L44 43Z');
  shape(c, '#fffadb', 'M76 13L78 21L85 23L78 25L76 33L74 25L67 23L74 21Z');
}

export function artwork() {
  return {
    sky: paint(960, 640, sky), forest: paint(960, 640, forest),
    plane: paint(380, 208, plane), gem: paint(96, 96, crystal),
    prop: paint(40, 160, c => {
      shape(c, '#f8edd3ba', 'M18 78Q-4 -10 20 3Q38 16 22 78L23 83Q43 170 20 157Q2 142 18 83Z');
      circle(c, ink, 20, 80, 11); circle(c, '#ffbf44', 20, 80, 7);
    }),
    mist: paint(320, 64, c => {
      shape(c, '#fff1c7', 'M0 45L52 37Q73 21 108 32Q155 -19 205 28Q239 16 257 38L320 45ZM83 57L234 51L271 56Z');
    }),
    tower: paint(58, 240, c => {
      shape(c, '#564766', 'M13 239L25 0H33L45 239Z');
      shape(c, '#ecc29e', 'M26 12H29V239H17Z');
    }),
    rotor: paint(232, 232, c => {
      c.translate(116, 116);
      for (let n = 0; n < 3; ++n) {
        shape(c, '#594a68', 'M-3 0L-8 -32L0 -113L6 -34L3 0Z');
        shape(c, '#f4cbad', 'M-3 -10L-6 -34L0 -113L0 -35Z');
        c.rotate(Math.PI * 2 / 3);
      }
      circle(c, '#423554', 0, 0, 10); circle(c, '#ffcf97', 0, 0, 6);
    })
  };
}
