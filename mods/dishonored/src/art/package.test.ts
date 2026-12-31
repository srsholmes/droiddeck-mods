import { expect, test } from "vitest";
import { pictures } from "./package.ts";

/** A made-up package with these pictures, laid out as the game's. */
function made(list: { name: string; format: string; width: number; height: number; flags?: number }[], { compressed = 0 } = {}) {
  const names = [
    "None",
    "Format",
    "ByteProperty",
    "EPixelFormat",
    "NeverStream",
    "BoolProperty",
    "SizeX",
    "IntProperty",
    "Core",
    "Class",
    "Texture2D",
    "Package",
  ];
  const id = (s: string) => (names.includes(s) ? names.indexOf(s) : names.push(s) - 1);
  const i32 = (...n: number[]) => {
    const b = Buffer.alloc(4 * n.length);
    n.forEach((x, i) => b.writeInt32LE(x | 0, 4 * i));
    return b;
  };
  const name = (s: string) => i32(id(s), 0);
  const text = (s: string) => Buffer.concat([i32(s.length + 1), Buffer.from(`${s}\0`, "latin1")]);
  const bodies = list.map((p) => {
    const size = (p.width * p.height) / (p.format === "PF_DXT1" ? 2 : 1);
    return Buffer.concat([
      i32(7),
      ...[name("SizeX"), name("IntProperty"), i32(4, 0), i32(p.width)],
      ...[name("Format"), name("ByteProperty"), i32(8, 0), name("EPixelFormat"), name(p.format)],
      ...[name("NeverStream"), name("BoolProperty"), i32(0, 0), Buffer.from([1])],
      name("None"),
      i32(0, 0, 0, 0),
      i32(2), // two sizes; the first one counts
      ...[i32(p.flags ?? 0, size, size, 0), Buffer.alloc(size, list.indexOf(p) + 1), i32(p.width, p.height)],
      ...[i32(0, 1, 1, 0), Buffer.from([9]), i32(p.width / 2, p.height / 2)],
    ]);
  });
  const imports = Buffer.concat([name("Core"), name("Class"), i32(0), name("Package"), name("Core"), name("Class"), i32(0), name("Texture2D")]);
  list.forEach((p) => id(p.name));
  const nameTable = Buffer.concat(names.map((s) => Buffer.concat([text(s), Buffer.alloc(8)])));
  const head = 12 + 9 + 4 + 11 * 4 + 16 + 4 + 12 + 4 * 4;
  const exportsAt = head + nameTable.length + imports.length;
  let at = exportsAt + list.length * 68;
  const exports = Buffer.concat(
    list.map((p, i) => {
      const row = Buffer.concat([i32(-2, 0, 0), name(p.name), i32(0, 0, 0, bodies[i]!.length, at, 0, 0), Buffer.alloc(20)]);
      at += bodies[i]!.length;
      return row;
    }),
  );
  const start = Buffer.concat([
    i32(0x9e2a83c1, 0, 0),
    text("None"),
    i32(8, names.length, head, list.length, exportsAt, 2, head + nameTable.length, 0, 0, 0, 0, 0),
    Buffer.alloc(16),
    i32(1, 0, 0, 0),
    i32(9098, 133, compressed, 0),
  ]);
  expect(start.length).toBe(head);
  return new Uint8Array(Buffer.concat([start, nameTable, imports, exports, ...bodies])).buffer;
}

test("finds pictures by name, whatever the letters' size, and takes the largest one", () => {
  const all = pictures(
    made([
      { name: "Lamp_Large", format: "PF_DXT5", width: 8, height: 8 },
      { name: "Wall", format: "PF_DXT1", width: 16, height: 8 },
    ]),
  );
  expect([...all.keys()]).toEqual(["lamp_large", "wall"]);
  const { data, ...lamp } = all.get("lamp_large")!();
  expect(lamp).toEqual({ format: "bc3", width: 8, height: 8 });
  expect([data.length, data[0]]).toEqual([64, 1]);
  expect(all.get("wall")!()).toMatchObject({ format: "bc1", width: 16, height: 8 });
});

test("says what it can't do instead of giving a broken picture", () => {
  expect(() => pictures(new ArrayBuffer(64))).toThrow("not an Unreal package");
  expect(() => pictures(made([], { compressed: 2 }))).toThrow("compressed");
  const odd = pictures(made([{ name: "A", format: "PF_A8R8G8B8", width: 8, height: 8 }]));
  expect(() => odd.get("a")!()).toThrow("PF_A8R8G8B8");
  const cut = made([{ name: "A", format: "PF_DXT5", width: 8, height: 8 }]);
  expect(() => pictures(cut.slice(0, 200))).toThrow();
});

test("a damaged size ends with an error, not in a loop", () => {
  const file = made([{ name: "A", format: "PF_DXT5", width: 8, height: 8 }]);
  const first = Buffer.from(file).indexOf(Buffer.from(new Int32Array([6, 0, 7, 0, 4]).buffer)); // SizeX, a whole number, 4 bytes
  expect(first).toBeGreaterThan(0);
  new DataView(file).setInt32(first + 16, -24, true);
  expect(() => pictures(file).get("a")!()).toThrow("damaged");
});
