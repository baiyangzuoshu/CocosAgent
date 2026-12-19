export {};

const scene = 1 << 0;
const board = 1 << 1;
const popup = 1 << 2;
const batches = [
  { name: "world", layer: scene },
  { name: "board", layer: board },
  { name: "button", layer: popup },
];
type Camera = { priority: number; visibility: number; clear: boolean };
const main: Camera = { priority: 0, visibility: scene, clear: true };
const ui: Camera = { priority: 10, visibility: board, clear: false };

function draw(
  label: string,
  cameras: Camera[],
  hits: number,
  finalNames: string,
) {
  const target: string[] = [];
  let buttonHits = 0;
  for (const camera of cameras.sort((a, b) => a.priority - b.priority)) {
    if (camera.clear) target.length = 0;
    for (const batch of batches) {
      if ((camera.visibility & batch.layer) === 0) continue;
      target.push(batch.name);
      if (batch.name === "button") buttonHits++;
    }
  }
  console.log(`${label}: buttonHits=${buttonHits} target=${target.join()}`);
  if (buttonHits !== hits || target.join() !== finalNames) {
    throw new Error(`${label} 筛选与清屏结果不符`);
  }
}

const withPopup = { ...ui, visibility: board | popup };
draw("missing", [ui, main], 0, "world,board");
draw("fixed", [withPopup, main], 1, "world,board,button");
draw(
  "twice",
  [withPopup, { ...main, visibility: scene | popup }],
  2,
  "world,button,board,button",
);
draw("lateClear", [withPopup, { ...main, priority: 20 }], 1, "world");
