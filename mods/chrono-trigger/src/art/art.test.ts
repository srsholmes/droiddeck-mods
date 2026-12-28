import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { expect, test, vi } from "vitest";
import { frontFrame, readFrames } from "./cel.ts";
import { readPack } from "./pack.ts";
import { createArt } from "./store.ts";
import { readTables, type TableFile } from "./tables.ts";

function pack(files: Record<string, Uint8Array>) {
  const pieces = Object.values(files).map((f) => gzipSync(f));
  const heads = Object.keys(files).map((k, i) => {
    const size = Buffer.alloc(4);
    size.writeUInt32LE(pieces[i]!.length);
    return Buffer.concat([Buffer.from([k.length]), Buffer.from(k), size]);
  });
  const head = Buffer.alloc(20);
  head.write("DDCTPACK");
  const all = Buffer.concat([head, ...heads, ...pieces]);
  [1, all.length, pieces.length].forEach((n, i) => all.writeUInt32LE(n, 8 + 4 * i));
  return new Uint8Array(all);
}
test("a cache file comes apart into its pieces, and only when it is whole", async () => {
  const file = pack({ a: Buffer.from("one"), bb: Buffer.from("two") });
  expect(Buffer.from(await readPack(file.buffer).get("bb")!()).toString()).toBe("two");
  expect(() => readPack(new ArrayBuffer(0))).toThrow("not filled yet");
  expect(() => readPack(file.slice(0, -1).buffer)).toThrow("not whole");
  expect(() => readPack(new Uint8Array([...new Uint8Array(8), ...file.slice(8)]).buffer)).toThrow("not filled yet");
});

const table = (rows: number[][], type: 1 | 2 = 1) => {
  const b = Buffer.alloc(4 + rows.flat().length * type);
  b.writeUInt32LE(rows.length);
  rows.flat().forEach((v, i) => (type === 1 ? b.writeUInt8(v, 4 + i) : b.writeUInt16LE(v, 4 + 2 * i)));
  return new Uint8Array(b);
};
function madeUp() {
  const tech = (row: number, kind: number, effect: number, mp: number[]) => [row, 0, 0, kind, 0, effect, 0, 0, 0, 0, 0, ...mp, 0];
  const none = [0xff, 0xff];
  const text = (s: string) => new TextEncoder().encode(s);
  const files: Record<TableFile, Uint8Array> = {
    monster: text("\ufeffBlob\r\nImp"),
    item: text("\nStick\nPotion"),
    tech: text(["", "Swing", "★Zap", ...Array(54).fill(""), "Both"].join("\n")),
    map: text("A,Old \\Mill\nB,? ? ?"),
    gain: table([[0, 0, 0, 0, 0], [0, 0, 0, 2, 0]], 2), // prettier-ignore
    rooms: table([[41, 1], [255, 2]], 2), // prettier-ignore
    chestat: table([[0], [2]], 2),
    chests: table([[0x0101, 0, 0], [0, 0, 0], [0x0203, 0, 0]], 2), // prettier-ignore
    techbase: table(
      Array.from({ length: 58 }, (_, i) =>
        i === 2 ? tech(0x80, 0x82, 1, [2, ...none]) : i === 57 ? tech(7, 0x14, 1, [9, 2, 0xff]) : tech(0, 4, 1, [1, ...none]),
      ),
    ),
    techwho: table([[0, 0xff, 0xff], ...Array(6).fill([1, 0xff, 0xff]), [1, 0, 0xff]]),
    techneed: table([[2, 1, 0]]),
    techmp: table(Array.from({ length: 10 }, (_, i) => [i])),
    techhit: table([Array(12).fill(0), [0, 0, 0, 0, 0, 0, 0, 0, 0, 7, 0, 0]]),
    techaim: table(Array.from({ length: 58 }, (_, i) => [i === 57 ? 8 : 7, 0])),
  };
  return files;
}
test("made-up tables: techs alone and together, charms, chests", () => {
  const t = readTables(madeUp());
  expect(t.monsters).toEqual(["Blob", "Imp"]);
  expect([...t.charms]).toEqual([[1, "Potion"]]);
  expect(t.techs[0]).toEqual({ id: 1, name: "Swing", magic: false, by: [{ hero: 0, mp: 1, needs: 1 }], elements: 0, power: 7, reach: "one" });
  expect(t.techs[1]).toMatchObject({ name: "Zap", magic: true, elements: 1 });
  expect(t.techs.at(-1)).toEqual({ id: 57, name: "Both", magic: false, by: [{ hero: 0, mp: 2, needs: 2 }, { hero: 1, mp: 9, needs: 1 }], elements: 8, power: 7, reach: "all" }); // prettier-ignore
  expect(t.rooms).toEqual([{ name: "Old Mill", bank: 41, chests: [0] }, { bank: 255, chests: [2] }]); // prettier-ignore
});

test("a cache file that could not be fetched is fetched again when the helper has news", async ({ onTestFinished }) => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const answers = [new Response(null, { status: 500 }), new Response(pack(madeUp()))];
  vi.stubGlobal("fetch", async () => answers.shift());
  onTestFinished(() => void vi.unstubAllGlobals());
  onTestFinished(() => void vi.restoreAllMocks());
  const art = createArt();
  art.offer(["core"], (name) => name);
  await vi.waitFor(() => expect(art.get().failed).toEqual(["core"]));
  expect(art.get().tables).toBeUndefined();
  art.offer(["core"], (name) => name);
  expect(art.get().failed).toEqual([]);
  await vi.waitFor(() => expect(art.get().tables?.monsters).toEqual(["Blob", "Imp"]));
});

test("tiles of a monster", () => {
  const frames = readFrames(Uint8Array.from([0, 0, 0, 2, 0, 2, 0, 1, 0x12, 0, 0xf8, 4, 1, 1, 0, 1, 0, 0, 2]));
  expect(frames).toEqual([[{ sx: 160, sy: 0, x: -16, y: 8, flipX: true, flipY: false }], [{ sx: 0, sy: 128, x: 0, y: 0, flipX: false, flipY: true }]]); // prettier-ignore
  expect(frontFrame(1, [[], frames[0]!])).toBe(frames[0]);
});

/* With your own copy of the game (scripts/game-files.sh): known facts must come out. */
const own = join(import.meta.dirname, "../../game-files/CTDS/cache/core.bin");
test.skipIf(!existsSync(own))("the real tables say what is known about the game", async () => {
  const file = readPack(new Uint8Array(readFileSync(own)).buffer);
  const names = [
    "monster",
    "item",
    "tech",
    "map",
    "gain",
    "rooms",
    "chestat",
    "chests",
    "techbase",
    "techwho",
    "techneed",
    "techmp",
    "techhit",
    "techaim",
  ] as const;
  const t = readTables(Object.fromEntries(await Promise.all(names.map(async (n) => [n, await file.get(n)!()]))) as Record<TableFile, Uint8Array>);
  const tech = (name: string) => t.techs.find((x) => x.name === name);
  expect(tech("Luminaire")).toMatchObject({ by: [{ hero: 0, mp: 20, needs: 8 }], elements: 1, power: 0x32, reach: "all" });
  expect(tech("Fire II")).toMatchObject({ by: [{ hero: 2, mp: 8 }], elements: 8 });
  expect(tech("X-Strike")?.by.map((b) => b.hero)).toEqual([0, 4]);
  expect(t.techs).toHaveLength(111);
  expect(t.charms.get(126)).toBe("Mermaid Helm");
  expect(t.rooms.filter((r) => r.name === "Denadoro Mountains").reduce((n, r) => n + r.chests.length, 0)).toBe(19);
});
