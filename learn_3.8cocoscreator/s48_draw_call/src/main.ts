export {};

type Batch = {
  visFlags: number;
  phases: string[];
  firstIndex: number;
  indexCount: number;
  stride: number;
};

function record(batches: Batch[], visibility: number, phase: string) {
  let draws = 0;
  const offsets: number[] = [];
  for (const batch of batches) {
    if (!(visibility & batch.visFlags)) continue;
    for (const pass of batch.phases) {
      if (pass !== phase) continue;
      if (batch.indexCount > 0) offsets.push(batch.firstIndex * batch.stride);
      draws++;
    }
  }
  const report = `${batches.length} / ${draws} / ${offsets.length} / ${
    offsets.join(",") || "-"
  }`;
  console.log(report);
  return report;
}

const icons: Batch = {
  visFlags: 2,
  phases: ["ui", "shadow"],
  firstIndex: 6,
  indexCount: 12,
  stride: 2,
};
const double = { ...icons, phases: ["ui", "ui"] };
const results = [
  record([icons], 1, "ui"),
  record([icons], 2, "ui"),
  record([double], 2, "ui"),
  record([{ ...icons, indexCount: 0 }], 2, "ui"),
];
const expected = [
  "1 / 0 / 0 / -",
  "1 / 1 / 1 / 12",
  "1 / 2 / 2 / 12,12",
  "1 / 1 / 0 / -",
];
if (results.some((line, i) => line !== expected[i])) {
  throw new Error("检查可见层、阶段、索引单位或计数位置");
}
