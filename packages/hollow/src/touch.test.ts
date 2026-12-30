import { expect, test, vi } from "vitest";
import { HOLD_MS, SHOW_MS, touchHandlers, type Touch } from "./touch.ts";

function hand(more: (said: (string | number)[][]) => Partial<Touch> = () => ({})) {
  const said: (string | number)[][] = [];
  const { on, letGo } = touchHandlers(() => ({
    onMove: (dx, dy) => said.push(["move", dx, dy]),
    onPinch: (f, x, y, dx, dy) => said.push(["pinch", Math.round(f * 100) / 100, x, y, dx, dy]),
    ...more(said),
  }));
  const currentTarget = { setPointerCapture() {}, getBoundingClientRect: () => ({ left: 10, top: 20 }) as DOMRect };
  const e = (pointerId: number, clientX: number, clientY: number) => ({ pointerId, clientX, clientY, currentTarget });
  return { said, on, e, letGo };
}

test("a tap stays a tap", () => {
  const { said, on, e } = hand();
  on.onPointerDown(e(1, 100, 100));
  on.onPointerMove(e(1, 104, 103));
  on.onPointerUp(e(1, 104, 103));
  let stopped = false;
  on.onClickCapture({ stopPropagation: () => (stopped = true), preventDefault() {} });
  expect([said, stopped]).toEqual([[], false]);
});

test("one finger moves the map, with the way it went before that was sure", () => {
  const { said, on, e } = hand();
  on.onPointerDown(e(1, 100, 100));
  on.onPointerMove(e(1, 104, 100));
  on.onPointerMove(e(1, 110, 100));
  on.onPointerMove(e(1, 113, 101));
  expect(said).toEqual([
    ["move", 10, 0],
    ["move", 3, 1],
  ]);
});

test("two fingers zoom about the point between them", () => {
  const { said, on, e } = hand();
  on.onPointerDown(e(1, 100, 100));
  on.onPointerDown(e(2, 200, 100));
  on.onPointerMove(e(2, 300, 100));
  expect(said).toEqual([["pinch", 2, 190, 80, 50, 0]]);
});

test("one finger lifted: the other one goes on without a jump, and it was no tap", () => {
  const { said, on, e } = hand();
  on.onPointerDown(e(1, 100, 100));
  on.onPointerDown(e(2, 200, 100));
  on.onPointerMove(e(2, 300, 100));
  on.onPointerUp(e(2, 300, 100));
  on.onPointerMove(e(1, 101, 100));
  expect(said.at(-1)).toEqual(["move", 1, 0]);
  on.onPointerUp(e(1, 101, 100));
  let stopped = false;
  on.onClickCapture({ stopPropagation: () => (stopped = true), preventDefault() {} });
  expect(stopped).toBe(true);
});

test("a third finger does nothing", () => {
  const { said, on, e } = hand();
  for (const id of [1, 2, 3]) on.onPointerDown(e(id, id * 100, 100));
  on.onPointerMove(e(3, 350, 100));
  expect(said).toEqual([]);
});

const holding = (said: (string | number)[][]): Partial<Touch> => ({
  onTap: (x, y) => said.push(["tap", x, y]),
  onHold: (x, y) => said.push(["hold", x, y]),
  onHolding: (at) => said.push(at ? ["resting", at.x, at.y] : ["let go"]),
});

test("a finger that stays is a hold, and no tap afterwards", () => {
  vi.useFakeTimers();
  const { said, on, e } = hand(holding);
  on.onPointerDown(e(1, 100, 100));
  vi.advanceTimersByTime(SHOW_MS);
  expect(said).toEqual([["resting", 90, 80]]);
  vi.advanceTimersByTime(HOLD_MS);
  on.onPointerUp(e(1, 100, 100));
  expect(said.slice(1)).toEqual([["let go"], ["hold", 90, 80]]);
  vi.useRealTimers();
});

test("moving away or a second finger is no hold", () => {
  vi.useFakeTimers();
  for (const spoil of [
    (h: ReturnType<typeof hand>) => h.on.onPointerMove(h.e(1, 130, 100)),
    (h: ReturnType<typeof hand>) => h.on.onPointerDown(h.e(2, 200, 100)),
  ]) {
    const h = hand(holding);
    h.on.onPointerDown(h.e(1, 100, 100));
    vi.advanceTimersByTime(SHOW_MS);
    spoil(h);
    vi.advanceTimersByTime(HOLD_MS);
    expect(h.said.map(([what]) => what)).not.toContain("hold");
    expect(h.said).toContainEqual(["let go"]);
  }
  vi.useRealTimers();
});

test("a short touch is a tap, where it was", () => {
  const { said, on, e } = hand(holding);
  on.onPointerDown(e(1, 100, 100));
  on.onPointerUp(e(1, 102, 101));
  expect(said).toContainEqual(["tap", 92, 81]);
});

test("two fingers that go up again without moving are no tap", () => {
  for (const second of ["onPointerUp", "onPointerCancel"] as const) {
    const { said, on, e } = hand(holding);
    on.onPointerDown(e(1, 100, 100));
    on.onPointerDown(e(2, 200, 100));
    on[second](e(2, 200, 100));
    on.onPointerUp(e(1, 100, 100));
    expect(said.map(([what]) => what)).not.toContain("tap");
  }
});

test("taken off the page with a finger on it: no hold any more", () => {
  vi.useFakeTimers();
  const { said, on, e, letGo } = hand(holding);
  on.onPointerDown(e(1, 100, 100));
  letGo();
  vi.advanceTimersByTime(HOLD_MS);
  expect(said.map(([what]) => what)).not.toContain("hold");
  vi.useRealTimers();
});
