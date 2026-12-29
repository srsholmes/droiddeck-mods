import { expect, test } from "vitest";
import type { Entry } from "../protocol.ts";
import { edge, glide, hit, kept, NEAR, toScreen, whole, wrap, zoomed, type View } from "./map.ts";

const card = (id: string, x: number, y: number, size = 1): Entry => ({
  id,
  name: id,
  state: "visited",
  x,
  y,
  size,
  color: "#fff",
  unread: false,
  more: false,
  facts: [],
});
const size = { w: 538, h: 290 };
const all = [card("a", 0, 0, 2), card("b", 900, 400, 0.6), card("c", -500, -300)];

test("the whole map fits, with y pointing up", () => {
  const view = whole(all, size);
  for (const e of all) {
    const at = toScreen(e, view, size);
    expect(at.x).toBeGreaterThan(0);
    expect(at.x).toBeLessThan(size.w);
    expect(at.y).toBeGreaterThan(0);
    expect(at.y).toBeLessThan(size.h);
  }
  expect(toScreen(all[1]!, view, size).y).toBeLessThan(toScreen(all[2]!, view, size).y);
});

test("one card is not blown up, none is no crash", () => {
  expect(whole([all[0]!], size).scale).toBeLessThanOrEqual(NEAR);
  expect(whole([], size).scale).toBe(NEAR);
});

test("a finger finds small cards too, and the closest one", () => {
  const far: View = { x: 0, y: 0, scale: 0.2 };
  expect(hit(all, { x: size.w / 2 + 180 + 18, y: size.h / 2 - 80 }, far, size)?.id).toBe("b");
  expect(hit(all, { x: 5, y: 5 }, far, size)).toBeUndefined();
});

test("zooming keeps the point under the fingers", () => {
  const view: View = { x: 10, y: 20, scale: 1 };
  const at = { x: 100, y: 50 };
  const point = { x: view.x + (at.x - size.w / 2), y: view.y - (at.y - size.h / 2) };
  const after = toScreen(point, zoomed(view, 1.5, at, size), size);
  expect(after.x).toBeCloseTo(at.x);
  expect(after.y).toBeCloseTo(at.y);
});

test("the map cannot be lost", () => {
  const view = kept({ x: 1e6, y: -1e6, scale: 0.0001 }, all, size);
  expect(view.x).toBeLessThan(1000);
  expect(view.scale).toBe(whole(all, size).scale);
});

test("gliding arrives", () => {
  let view: View = { x: 0, y: 0, scale: 0.2 };
  const to: View = { x: 500, y: 90, scale: 1.75 };
  for (let n = 0; n < 60; n++) view = glide(view, to);
  expect(view).toBe(to);
});

test("arrows start at the edge of a card", () => {
  expect(edge(card("a", 0, 0), { x: 1000, y: 0 })).toEqual({ x: 55, y: 0 });
  expect(edge(card("a", 0, 0), { x: 0, y: 0 })).toEqual({ x: 0, y: 0 });
});

test("names wrap, and long ones say that there is more", () => {
  const measure = (s: string) => s.length;
  expect(wrap("Old Camp by the River", 10, 3, measure)).toEqual(["Old Camp", "by the", "River"]);
  expect(wrap("Old Camp by the River", 10, 2, measure)).toEqual(["Old Camp", "by the Ri…"]);
  expect(wrap("Donaudampfschiff", 8, 2, measure)).toEqual(["Donauda…"]);
});
