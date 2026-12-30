// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { toScreen } from "./map.ts";
import { useMapView } from "./view.ts";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const size = { w: 500, h: 300 };
const room = (x: number) => ({ zone: "A", x, y: 0, w: 2, h: 2 });
const small = [room(0), room(30)];
type Props = Pick<Parameters<typeof useMapView>[0], "rooms" | "me" | "look">;

let root: Root;
let now: ReturnType<typeof useMapView>;
let frames: Map<number, FrameRequestCallback>;
let time = 0;
function Map_(props: Props) {
  now = useMapView({ size, zone: "A", draw() {}, shown: [], ...props });
  return null;
}
const show = (props: Props) => act(() => root.render(<Map_ {...props} />));
/** The browser's next frame. What the page has asked for so far runs before it draws itself again. */
const frame = (ms = 34) => {
  const due = [...frames.values()];
  frames.clear();
  time += ms;
  for (const run of due) run(time);
};
const settle = () => act(() => Array.from({ length: 60 }, () => frame()));

beforeEach(() => {
  frames = new Map();
  time = 0;
  let id = 0;
  vi.stubGlobal("requestAnimationFrame", (run: FrameRequestCallback) => (frames.set(++id, run), id));
  vi.stubGlobal("cancelAnimationFrame", (which: number) => frames.delete(which));
  root = createRoot(document.createElement("div"));
  show({ rooms: small, me: { x: 0, y: 0 }, look: undefined });
  settle();
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

test("a pinch ends where the fingers put it, also when an old frame is still to come", () => {
  const before = toScreen(now.view.current, size, 0.5, 0);
  for (let i = 0; i < 15; i++)
    act(() => {
      now.onPinch(0.5 ** (1 / 15), before.x, before.y, 0, 0);
      frame();
    });
  expect(now.view.current.scale).toBeCloseTo(42);
  expect(toScreen(now.view.current, size, 0.5, 0).x).toBeCloseTo(before.x);
  settle();
  expect(now.view.current.scale).toBeCloseTo(42);
});

test("the first drag away from the player is not taken back by a glide still going on", () => {
  show({ rooms: small, me: { x: 3, y: 0 }, look: undefined });
  act(() => {
    frame();
    now.onMove(-84, 0);
  });
  const { x } = now.view.current;
  settle();
  expect(now.view.current.x).toBe(x);
});

const everything = () => {
  const at = small.map((r) => toScreen(now.view.current, size, r.x, r.y).x);
  return at.every((x) => x > 0 && x < size.w);
};
const outwards = () => {
  for (let n = 0; n < 5 && !now.whole; n++) act(() => now.step());
  settle();
};

test("further out ends with everything in sight, also after a drag", () => {
  act(() => now.onMove(-900, 0));
  settle();
  outwards();
  expect(now.whole).toBe(true);
  expect(everything()).toBe(true);
  act(() => now.step());
  settle();
  expect(now.view.current.scale).toBe(84);
});

test("a pinch as far out as it goes is the whole map, and one the other way leaves it", () => {
  act(() => now.onPinch(0.01, 100, 100, 0, 0));
  settle();
  expect(now.whole).toBe(true);
  expect(everything()).toBe(true);
  const { scale } = now.view.current;
  for (let i = 0; i < 10; i++) act(() => (now.onPinch(1.02, 250, 150, 0, 0), frame()));
  expect(now.whole).toBe(false);
  expect(now.view.current.scale).toBeCloseTo(scale * 1.02 ** 10);
});

test("fingers that go on after the whole map is reached do not move it", () => {
  act(() => now.onPinch(0.01, 100, 100, 0, 0));
  settle();
  const there = { ...now.view.current };
  for (let i = 0; i < 10; i++) act(() => now.onPinch(0.9, 100, 100, 10, 0));
  settle();
  expect(now.view.current).toEqual(there);
});

test("a whole map that was dragged also makes room for more", () => {
  outwards();
  act(() => now.onMove(20, 0));
  settle();
  const { scale } = now.view.current;
  show({ rooms: [...small, room(60)], me: { x: 0, y: 0 }, look: undefined });
  settle();
  expect(now.view.current.scale).toBeLessThan(scale * 0.6);
});

test("the whole map stays whole when it grows", () => {
  outwards();
  const { scale } = now.view.current;
  show({ rooms: [...small, room(60)], me: { x: 0, y: 0 }, look: undefined });
  settle();
  expect(now.whole).toBe(true);
  expect(now.view.current.scale).toBeLessThan(scale * 0.6);
});

test("a place to look at, and back", () => {
  outwards();
  show({ rooms: small, me: { x: 0, y: 0 }, look: { x: 30, y: 0 } });
  settle();
  expect(now.view.current).toEqual({ x: 30, y: 0, scale: 84 });
  act(() => now.onMove(50, 0));
  show({ rooms: small, me: { x: 0, y: 0 }, look: undefined });
  expect(now.free).toBe(true);
  act(() => now.back());
  settle();
  expect(now.view.current.x).toBe(0);
});
