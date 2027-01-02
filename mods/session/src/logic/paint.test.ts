import { expect, test } from "vitest";
import { levelOf } from "./level.ts";
import { grain, isTall, lift, paint, paintTall, swept, type Pen } from "./paint.ts";

/** Counts what is filled and stroked, and notices a number that is none. */
function pen() {
  const did = { fills: 0, strokes: 0, bad: 0 };
  const see = (...n: unknown[]) => void (did.bad += n.filter((x) => typeof x === "number" && !Number.isFinite(x)).length);
  const p: Pen = {
    ...{ beginPath: see, moveTo: see, lineTo: see, closePath: see, ellipse: see, fillStyle: "", strokeStyle: "", lineWidth: 1, lineJoin: "round" },
    fill: () => void did.fills++,
    stroke: () => void did.strokes++,
    fillRect: (...n) => (did.fills++, see(...n)),
  };
  return { p, did };
}
const frame = (scale: number, left = -20, top = -20) => ({ left, top, scale, width: 400, height: 400 });
const one = (kind: number, a = 40, b = 12, high = 12) => levelOf({ boxes: [0, 0, a, b, 300, 0, high, kind], green: [] });

test("every kind can be painted, from far away to one staircase", () => {
  for (let kind = 0; kind <= 16; kind++)
    for (const [a, b] of [
      [40, 12],
      [2, 30],
      [200, 190],
      [1, 0],
    ] as const)
      // prettier-ignore
      for (const high of [0, 12, 300])
        for (const scale of [0.4, 7, 60]) {
          const [{ p, did }, bare] = [pen(), pen()];
          const none = levelOf({ boxes: [], green: [] });
          (paint(bare.p, none, frame(scale, -200 / scale, -200 / scale)), paintTall(bare.p, none, frame(scale, -200 / scale, -200 / scale)));
          (paint(p, one(kind, a, b, high), frame(scale, -200 / scale, -200 / scale)), paintTall(p, one(kind, a, b, high), frame(scale, -200 / scale, -200 / scale)));
          expect(did.bad, `${kind} ${a} ${b} ${high} at ${scale}`).toBe(0);
// what is less than a few px wide is left out from far away
          if (scale === 60 && b > 1 && high) expect(did.fills + did.strokes, `${kind} ${a} ${b} ${high}`).toBeGreaterThan(bare.did.fills + bare.did.strokes);
        }
});

test("steps are drawn clearer the closer one is", () => {
  const lines = (scale: number) => {
    const { p, did } = pen();
    let n = 0;
    paint({ ...p, moveTo: () => void n++ }, one(4, 24, 60, 12), frame(scale, -5, -5));
    return n + did.strokes;
  };
  expect(lines(30)).toBeGreaterThan(lines(3));
});

test("what is outside of the frame costs nothing", () => {
  const [near, far] = [pen(), pen()];
  (paint(near.p, one(7), frame(10)), paint(far.p, one(7), frame(10, 500, 500)));
  expect(far.did.fills).toBeLessThan(near.did.fills);
});

test("houses and trees are a layer of their own", () => {
  const green = levelOf({ boxes: [], green: [0, 0, 30, 0, 80] });
  expect([isTall(one(1, 90, 90, 200), frame(10)), isTall(one(3, 90, 90, 2), frame(10)), isTall(green, frame(10)), isTall(green, frame(10, 500))]).toEqual([true, false, true, false]); // prettier-ignore
});

test("what is higher is drawn higher up, but never so far that it hides a whole street", () => {
  expect([lift(1) > 0.3, lift(20) > lift(10), lift(500) <= 12]).toEqual([true, true, true]);
});

test("a shadow is the shape, the shape moved, and what lies between", () => {
  const s = swept([0, 0, 10, 0, 10, 10, 0, 10], 5, 5);
  expect(s).toHaveLength(12);
  expect(s).not.toContain(NaN);
  const size = s.reduce((n, _, i) => (i % 2 ? n : n + s[i]! * s[(i + 3) % 12]! - s[(i + 2) % 12]! * s[i + 1]!), 0) / 2;
  expect(Math.abs(size)).toBe(200);
});

test("the grain is the same every time", () => expect(grain()).toEqual(grain()));
