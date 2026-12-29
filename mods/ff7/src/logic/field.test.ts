import { expect, test } from "vitest";
import { CHEST_BIT, FLOOR_BIT, madeUpField, madeUpFile } from "../testing/made-up.ts";
import { Bytes, fromBase64, unpackLzs } from "./bytes.ts";
import { fromMiddleOf, readCamera } from "./camera.ts";
import { markersFor, type Field } from "./markers.ts";
import { paint } from "./painting.ts";
import { joinScene, type Scene } from "./scene.ts";
import { readFloor, readPlan } from "./script.ts";
import { ff7Text } from "./text.ts";

const scene: Scene = { rev: 1, id: 150, sections: new Map([...madeUpField()].map(([n, b]) => [n, new Bytes(b)])) };
const plan = readPlan(scene);
const project = readCamera(scene.sections.get(1))!;
const field = (more: Partial<Field> = {}): Field => ({ id: 150, rev: 1, shown: [0, 1, 2], linesOff: [], ...more });
const vars = (...bits: number[]) => {
  const v = new Uint8Array(1280);
  for (const b of bits) v[b >> 3]! |= 1 << (b & 7);
  return v;
};
const texts = (f: Field, v: Uint8Array, places = new Map<number, string>(), hints = true) =>
  markersFor(plan, project, f, v, undefined, places, hints).map((m) => `${m.kind}: ${m.text}`);

test("reads things, doors and save points from the scripts", () => {
  expect(plan.things).toEqual([
    { kind: "item", what: 1, at: [95, -30, 0], taken: [CHEST_BIT], model: 1, lines: [] },
    { kind: "materia", what: 49, at: [-140, -85, 0], taken: [FLOOR_BIT], lines: [2] },
  ]);
  expect(plan.doors.map((d) => d.to)).toEqual([12, 200]);
  expect(plan.saves).toEqual([[20, -95, 0]]);
});

test("a thing goes away when it is taken, and unknown places are not named", () => {
  expect(texts(field(), vars())).toEqual(["take: Item", "take: Materia", "save: Save point", "door: World map", "door: Exit"]);
  expect(texts(field(), vars(CHEST_BIT))).not.toContain("take: Item");
  expect(texts(field({ shown: [0, 2] }), vars())).not.toContain("take: Item");
  expect(texts(field({ linesOff: [2] }), vars())).not.toContain("take: Materia");
  expect(texts(field(), vars(), new Map([[200, "Old Mill"]]))).toContain("door: Old Mill");
});

test("puts a field spot on the painting, and gives up with a second camera", () => {
  expect(project([95, -30, 0])).toEqual({ x: 95, y: 30 });
  const one = madeUpField().get(1)!;
  expect(readCamera(new Bytes(Uint8Array.from([...one, ...one])))).toBeTypeOf("function");
  expect(readCamera(new Bytes(Uint8Array.from([...one, ...one.map((b, i) => (i === 20 ? b + 1 : b))])))).toBeUndefined();
  expect(readCamera(undefined)).toBeUndefined();
});

test("paints the whole scene, and says why when it cannot", () => {
  const p = paint(scene);
  expect([p.width, p.height, p.pixels.length]).toEqual([480, 352, 480 * 352 * 4]);
  expect(p.pixels[3]).toBe(255);
  const [r, g, b] = p.pixels.subarray((190 * 480 + 357) * 4);
  expect(r).toBeGreaterThan(b!); // the lit door of the hut
  expect(g).toBeGreaterThan(b!);
  const broken = new Map(scene.sections).set(8, new Bytes(new Uint8Array(50)));
  expect(() => paint({ ...scene, sections: broken })).toThrow("no painting");
});

test.each([
  ["sticks out of the declared size", { columns: 4, declared: 16 }],
  ["fits in the declared size", { columns: 1, declared: 32 }],
  ["is not there, only a margin nobody painted", { columns: 0, declared: 16 }],
])("the picture is only what is painted when a mod's flat filler %s", (_, filler) => {
  const plain = paint(scene);
  const framed = paint({ ...scene, sections: new Map([...madeUpField(480, filler)].map(([n, b]) => [n, new Bytes(b)])) });
  expect([framed.width, framed.height, framed.x, framed.y]).toEqual([480, 352, 0, 0]);
  expect(Buffer.from(framed.pixels.buffer).equals(Buffer.from(plain.pixels.buffer))).toBe(true);
});

test("spots stay on the same piece of art when one side of the picture is cut", () => {
  // without its left four columns: 64 pixels fewer, so the middle moves 32 to the right
  const b = Uint8Array.from(madeUpField().get(8)!);
  const first = Buffer.from(b).indexOf("BACK") + 16;
  for (let i = 0; i < 22 * 30; i++) if (i % 30 < 4) b.set([0x10, 0x27], first + 52 * i); // far away
  const cut = paint({ ...scene, sections: new Map(scene.sections).set(8, new Bytes(b)) });
  expect([cut.width, cut.height, cut.x, cut.y]).toEqual([416, 352, 32, 0]);
  const whole = paint(scene);
  const under = (p: typeof cut, at: { x: number; y: number }) => [
    ...p.pixels.subarray(((at.y + p.height / 2) * p.width + at.x + p.width / 2) * 4).subarray(0, 3),
  ];
  const chest = [95, -30, 0] as const;
  expect(fromMiddleOf(cut, project)(chest)).toEqual({ x: 63, y: 30 });
  expect(under(cut, fromMiddleOf(cut, project)(chest)!)).toEqual(under(whole, project(chest)!));
});

test("cut-off files end in nothing or an error, never in a hang", () => {
  for (const [n, b] of madeUpField())
    for (const part of [0, 1, 40, b.length >> 1]) {
      const cut = { ...scene, sections: new Map(scene.sections).set(n, new Bytes(b.slice(0, part))) };
      for (const read of [() => paint(cut), () => readPlan(cut), () => readFloor(cut.sections.get(4)), () => readCamera(cut.sections.get(1))]) {
        try {
          read();
        } catch (e) {
          expect(e).toBeInstanceOf(Error);
        }
      }
    }
});

test("joins the halves of a scene only when they belong together", () => {
  const half = (rev: number, data: string) => ({ rev, id: 1, total: 4, sections: [[0, 1], [8, 3]] as [number, number][], data }); // prettier-ignore
  const joined = joinScene(half(1, "AQID"), half(1, "BA=="));
  expect([...joined!.sections.get(8)!.raw]).toEqual([2, 3, 4]);
  expect(joinScene(half(1, "AQID"), half(2, "BA=="))).toBeUndefined();
  expect(joinScene(half(1, "AQID"), half(1, ""))).toBeUndefined();
  expect(joinScene(half(1, "AQID"), undefined)).toBeUndefined();
  expect(madeUpFile().length).toBeGreaterThan(60000);
});

test("unpacks LZS and reads FF7 text", () => {
  // three literals, then "3 bytes from the start again"
  const packed = Uint8Array.from([6, 0, 0, 0, 0b0111, 65, 66, 67, 0xee, 0xf0]);
  expect([...unpackLzs(new Bytes(packed)).raw]).toEqual([65, 66, 67, 65, 66, 67]);
  expect(ff7Text(new Bytes(Uint8Array.from([0x30, 0x4f, 0x54, 0x49, 0x4f, 0x4e, 0xff, 0x30])), 0, 8)).toBe("Potion");
  expect([...fromBase64("AQID")]).toEqual([1, 2, 3]);
});

test("without hints only the ways to places you have stood in are marked", () => {
  const at: Field = { id: 150, rev: 1, shown: [0, 1, 2], linesOff: [] };
  const v = new Uint8Array(1280);
  expect(texts(at, v, new Map(), false)).toEqual([]);
  expect(texts(at, v, new Map([[200, "Hut"]]), false)).toEqual(["door: Hut"]);
});
