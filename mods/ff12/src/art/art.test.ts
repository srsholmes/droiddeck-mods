import { expect, test } from "vitest";
import * as made from "../../game-src/test/made-up.ts";
import { readBoard, readNames } from "./battle.ts";
import { Bytes } from "./bytes.ts";
import { readExitNames, readLayouts, readRegion, readSlots, readSymbols } from "./region.ts";
import { readDirections, readGates, readHunts } from "./story.ts";
import { decode, readAreas, readLetters, readPeople, readTexts } from "./text.ts";

const letters = readLetters(made.font());

test("letters: the usual ones, and those only the font table knows", () => {
  expect(decode(made.text("Foe: HP < 50%, isn't 3-4."))).toBe("Foe: HP < 50%, isn't 3-4.");
  expect(decode(made.text("Ready?"))).toBeUndefined();
  expect(decode(made.text("Ready? é!"), letters)).toBe("Ready? é!");
  expect(() => readLetters(made.font().subarray(0, -1))).toThrow();
});

test("a text: colours are dropped, names inserted, and one with a number in it is not shown", () => {
  const colour = Buffer.from([15, 0x20, 0x81, 1]);
  expect(decode(Buffer.concat([colour, made.text("Red\nline")]), letters)).toBe("Red\nline");
  const names = new Map([[300, "Orla"]]);
  const line = Buffer.concat([made.text("Ask "), made.insert(300), made.text(".")]);
  expect(decode(line, letters, names)).toBe("Ask Orla.");
  expect(decode(line, letters, new Map())).toBeUndefined();
  expect(decode(line, letters)).toBeUndefined();
  expect(decode(Buffer.concat([made.text("Pay "), Buffer.from([15, 0x38, 0, 0x80, 0x80])]), letters, names)).toBeUndefined();
});

test("tables of texts, areas and people", () => {
  expect(readExitNames(readTexts(made.texts({ 7: "To the Pass", 900: "Mill" })), letters)).toEqual(new Map([[7, "To the Pass"], [900, "Mill"]])); // prettier-ignore
  expect(readAreas(made.areas({ 1: "The Weir", 3: "tst-room" }, 5), letters)).toEqual(new Map([[1, "The Weir"]]));
  expect(readPeople(made.people(["Orla", "Tam"]), letters)).toEqual(new Map([[0, "Orla"], [1, "Tam"]])); // prettier-ignore
  expect(() => readTexts(made.texts({ 1: "a" }).subarray(0, -1))).toThrow();
});

test("the story: gates, directions and hunts", () => {
  expect(readGates(made.gates([[10, 20], undefined, [5]]))).toEqual([[10, 20 | 0x8000], undefined, [5 | 0x8000]]);
  const lines = readDirections(made.directions([{ from: 0, gate: 0xffff, text: 1 }, { from: 9, gate: 3, text: 7 }]), made.guide(["Never", "Go north!"]), letters); // prettier-ignore
  expect(lines).toEqual([
    { from: 0, gate: 0xffff, text: "Go north!" },
    { from: 9, gate: 3, text: undefined },
  ]);
  const h = made.hunts([
    {
      quest: 128,
      title: 5,
      phases: [0, 1, 2, 3],
      pages: ["Posted", "Accepted", "Done"],
    },
    {
      quest: 131,
      title: 6,
      phases: [0, 2],
      pages: ["One", Buffer.concat([made.text("See "), made.insert(1)])],
    },
  ]);
  const read = readHunts(h.list, h.journal, readTexts(made.texts({ 5: "Rust Boar", 6: "Glasswing" })), letters, new Map([[1, "Tam"]]));
  expect(read.map((r) => [r.quest, r.title, r.pages])).toEqual([
    [128, "Rust Boar", ["Posted", "Accepted", "Done"]],
    [131, "Glasswing", ["One", "See Tam"]],
  ]);
  expect([...read[0]!.phases.subarray(0, 3)]).toEqual([0x10, 0x32, 0x33]);
});

test("the large table of names", () => {
  const names = readNames(
    made.battle({
      items: ["Tonic", "Strong Tonic"],
      equipment: ["Reed Blade"],
      magicks: ["Mend"],
      technicks: ["Whistle"],
      conditions: ["Foe: nearest", "Ally: HP < 50%"],
      licences: ["Blades 1", "Mending"],
      people: ["Orla", "Tam"],
      statuses: [{ name: "Out", bad: true }, { name: "Quick", bad: false }], // prettier-ignore
      elements: ["Ember", "Spark"],
    }),
    letters,
  );
  expect(names.things).toEqual(new Map([[0, "Tonic"], [1, "Strong Tonic"], [0x1000, "Reed Blade"], [0x3000, "Mend"], [0x4000, "Whistle"]])); // prettier-ignore
  expect([names.actions.get(0), names.actions.get(0x53), names.actions.get(0x96), names.actions.get(0x9e), names.actions.get(0x50)]).toEqual([
    "Mend",
    "Strong Tonic",
    "Attack",
    "Whistle",
    undefined,
  ]);
  expect(names.conditions.get(0x6001)).toBe("Ally: HP < 50%");
  expect([names.licences.get(1), names.people.get(1), names.elements.get(0)]).toEqual(["Mending", "Tam", "Ember"]);
  expect(names.statuses.get(1)).toEqual({ name: "Quick", bad: false });
  expect(() => readNames(Buffer.alloc(40), letters)).toThrow();
});

test("a licence board", () => {
  expect(readBoard(made.board(2, 2, [4, undefined, 0, 361]))).toEqual({
    width: 2,
    height: 2,
    squares: [4, undefined, 0, 361],
  });
  expect(() => readBoard(made.board(3, 2, [4]))).toThrow("does not fit");
});

test("a region: sheets with their corners, and the symbols of each area", () => {
  const ink = (n: number) => Uint8Array.from({ length: 512 * 64 }, () => n);
  const sheet = (map: number, n: number) => ({
    map,
    width: 512,
    height: 64,
    ink: ink(n),
    x0: -8.5 * n,
    z0: 3,
  });
  const mark = {
    map: 41,
    group: 9,
    type: 5,
    sx: 1,
    sy: 2,
    dx: -3,
    dy: 4,
    gate: 0x4002,
  };
  const r = readRegion(made.region([sheet(40, 1), sheet(41, 2), sheet(42, 128)], [mark, { ...mark, group: 2, type: 0 }, { ...mark, map: 42, group: 2 }]));
  expect(r.sheets.map((s) => [s.map, s.width, s.height, s.ink[7], s.x0, s.z0])).toEqual([
    [40, 512, 64, 1, -8.5, 3],
    [41, 512, 64, 2, -17, 3],
    [42, 512, 64, 128, -1088, 3],
  ]);
  expect(r.marks).toEqual([{ ...mark, index: 0 }, { ...mark, map: 42, group: 2, index: 0 }]); // prettier-ignore
});

test("layouts and slots", () => {
  const layout = {
    places: [{ map: 40, x: 10, y: 20 }],
    exits: [{ x: -5, y: 6, lx: 7, ly: -8, text: 9, gate: 0xffff }],
    links: [{ a: 40, b: 41, ax: 1, ay: 2, bx: 3, by: 4 }],
  };
  expect(readLayouts(made.layouts([{ places: [], exits: [], links: [] }, layout]))[1]).toEqual(layout);
  expect(readSlots(made.slots({ 1: 0x180, 2: 0x181 }, 4))).toEqual([undefined, 0x180, undefined, undefined]);
});

test("the symbols keep their own colours", () => {
  const colours = Array.from({ length: 32 }, (_, i) => [i, 2 * i, 3 * i, i ? 254 : 0] as [number, number, number, number]);
  const all = readSymbols(made.symbols(colours, (type, x, y) => (x === 0 && y === 0 ? 0 : type)));
  expect(all).toHaveLength(29);
  expect([all[9]!.width, all[9]!.height]).toEqual([24, 24]);
  expect([...all[9]!.rgba.subarray(0, 8)]).toEqual([0, 0, 0, 0, 9, 18, 27, 254]);
  expect([...all[17]!.rgba.subarray(4, 8)]).toEqual([17, 34, 51, 254]);
});

test("nothing is read from outside a file", () => {
  const b = new Bytes(Buffer.from([1, 2, 3]));
  expect(() => b.u16(2)).toThrow();
  expect(() => b.cut(1, 4)).toThrow();
  expect(() => b.text(0)).toThrow();
  for (const read of [readRegion, readLayouts, readSlots, readSymbols, readGates, readBoard, readTexts]) {
    expect(() => read(new Uint8Array(0))).toThrow();
    expect(() => read(Buffer.from("sloclmapNAV TIM2FLAGROM1licdst2e"))).toThrow();
  }
});
