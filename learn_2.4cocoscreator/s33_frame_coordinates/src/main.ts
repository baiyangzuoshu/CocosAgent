export {};
type Texture = { width: number; height: number };
class Frame {
  constructor(
    private readonly page: Texture,
    readonly x: number,
    readonly y: number,
    readonly size: number,
  ) {}
  getTexture() {
    return this.page;
  }
  uv() {
    const tex = this.getTexture();
    return [
      this.x / tex.width,
      this.y / tex.height,
      (this.x + this.size) / tex.width,
      (this.y + this.size) / tex.height,
    ];
  }
}
const sheet = { width: 2048, height: 2048 };
const atlas = new Map<string, Frame>();
for (let i = 0; i < 100; i++) {
  atlas.set(
    `icon_${String(i + 1).padStart(3, "0")}`,
    new Frame(sheet, (i % 10) * 128, Math.floor(i / 10) * 128, 128),
  );
}
const visible = [...atlas.values()].slice(0, 10);
function bytes(frames: Frame[]) {
  const textures = new Set(frames.map((f) => f.getTexture()));
  return [...textures].reduce((n, t) => n + t.width * t.height * 4, 0);
}
const first = atlas.get("icon_001")!;
const second = atlas.get("icon_002")!;
const mip0 = bytes(visible);
console.log(
  `items.plist 帧数=${atlas.size} 显示=${visible.length} 基础级=${
    mip0 / 2 ** 20
  } MiB`,
);
console.log(
  `只留一个=${bytes([first]) / 2 ** 20} MiB 另加一页=${
    bytes([first, new Frame({ ...sheet }, 0, 0, 128)]) / 2 ** 20
  } MiB`,
);
const a = { frame: first }, b = { frame: first };
const same = a.frame === b.frame;
a.frame = second;
console.log(
  `换前同帧=${same} 换后同帧=${a.frame === b.frame} 换后同页=${
    a.frame.getTexture() === b.frame.getTexture()
  }`,
);
console.log("两个矩形 UV", first.uv().join(), second.uv().join());
const small = bytes([new Frame({ width: 512, height: 512 }, 0, 0, 128)]);
console.log(`512×512=${small / 2 ** 20} MiB`);
if (
  atlas.size !== 100 || visible.length !== 10 || mip0 !== 16777216 ||
  bytes([first]) !== mip0 || small !== 1048576 || !same ||
  a.frame === b.frame || a.frame.getTexture() !== b.frame.getTexture() ||
  first.uv().join() !== "0,0,0.0625,0.0625" ||
  second.uv().join() !== "0.0625,0,0.125,0.0625"
) throw new Error("帧区域和整页存储应分别计量");
