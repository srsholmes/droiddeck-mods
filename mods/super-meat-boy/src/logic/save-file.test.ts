import { expect, test } from "vitest";
import { readSave } from "./save-file.ts";

function file() {
  const b = Buffer.alloc(7336);
  [0x53463031, 0, 0b101, 1234, 600].forEach((n, i) => b.writeUInt32LE(n, 4 * i));
  for (let i = 0; i < 600; i++) b.writeFloatLE(1e8, 140 + 12 * i);
  b.set([3, 1, 2, 0, 4, 0, 1], 20 + 12);
  b.writeFloatLE(7.5, 140 + 12 * 52);
  b.writeUInt32LE(3, 144 + 12 * 52);
  b.writeUInt32LE(8, 144 + 12 * 4);
  return b;
}
const read = (b: Buffer) => readSave(new Uint8Array(b).buffer);

test("the save says the same as the helper", () => {
  expect(read(file())).toMatchObject({ deaths: 1234, open: 5, levels: [[4, 8], [52, 3, 7.5]] }); // prettier-ignore
  expect(read(file())!.chapters).toHaveLength(7);
  expect(read(file())!.chapters[0]).toEqual({ light: 3, dark: 1, bandages: 2, warpLevels: 0, flags: 4, warps: 1 });
});
test("anything that is not a whole, sane save is refused", () => {
  const bad = (change: (b: Buffer) => void) => {
    const b = file();
    change(b);
    return read(b);
  };
  expect(read(file().subarray(0, 7000))).toBeUndefined();
  expect(bad((b) => b.writeUInt32LE(1, 0))).toBeUndefined();
  expect(bad((b) => b.writeUInt32LE(500, 16))).toBeUndefined();
  expect(bad((b) => b.writeUInt8(21, 32))).toBeUndefined();
  expect(bad((b) => b.writeFloatLE(Number.NaN, 140))).toBeUndefined();
  expect(bad((b) => b.fill(0, 140))).toBeUndefined();
  expect(bad((b) => b.writeFloatLE(-1, 140))).toBeUndefined();
});
