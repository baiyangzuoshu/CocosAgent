export {};

type Point = [number, number];

function project(density: number, includeOffset: boolean) {
  const width = 1280 * density;
  const height = 720 * density;
  const left = includeOffset ? width / 2 : 0;
  const viewportWidth = width / 2;
  const hand: Point = [100, -50];
  const ndc: Point = [hand[0] / 320, hand[1] / 360];
  const screen: Point = [
    left + (ndc[0] + 1) * viewportWidth / 2,
    (ndc[1] + 1) * height / 2,
  ];
  const scale = 2 * density;
  const uiWorld: Point = [
    (screen[0] - width / 2) / scale + 320,
    (screen[1] - height / 2) / scale + 180,
  ];
  const local: Point = [(uiWorld[0] - 320) / 2, uiWorld[1] - 180];
  return { screen, uiWorld, local };
}

function verify(label: string, got: Point, expected: Point) {
  console.log(`${label}: ${got}`);
  if (!got.every((n, i) => Math.abs(n - expected[i]) < 1e-7)) {
    throw new Error(`${label} 预期 ${expected}`);
  }
}

const first = project(1, true);
verify("screen", first.screen, [1060, 310]);
verify("uiWorld", first.uiWorld, [530, 155]);
verify("local", first.local, [105, -25]);
verify("withoutViewportOffset", project(1, false).local, [-55, -25]);
verify("doubleDensity", project(2, true).local, first.local);
