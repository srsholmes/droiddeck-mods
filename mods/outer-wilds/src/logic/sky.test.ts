import { expect, test } from "vitest";
import type { Sky } from "../protocol.ts";
import { labels, layout, named, PLANET, wanderers } from "./sky.ts";

const size = { w: 538, h: 300 };
const sky: Sky = {
  bodies: [
    { id: "inner", x: 5000, y: 0 },
    { id: "twin", x: 5000, y: 500 },
    { id: "home", x: 0, y: 8600 },
    { id: "moon", x: 900, y: 8600, of: "home" },
    { id: "outer", x: -20000, y: 0 },
  ],
  me: { x: 40, y: 8850 },
  ship: { x: 400, y: 8800 },
};

test("everything is inside the panel, in the right direction, inner before outer", () => {
  const { globes, sun } = layout(sky, size);
  for (const g of globes) {
    expect(g.x - g.r).toBeGreaterThanOrEqual(0);
    expect(g.x + g.r).toBeLessThanOrEqual(size.w);
    expect(g.y - g.r).toBeGreaterThanOrEqual(0);
    expect(g.y + g.r).toBeLessThanOrEqual(size.h);
  }
  const at = (id: string) => globes.find((g) => g.id === id)!;
  expect(at("home").y).toBeLessThan(sun.y);
  expect(at("outer").x).toBeLessThan(sun.x);
  expect(sun.x - at("outer").x).toBeGreaterThan(at("inner").x - sun.x);
  expect(at("moon").x).toBeGreaterThan(at("home").x);
});

test("twins, moons and marks never sit on top of each other", () => {
  const scene = layout(sky, size);
  const at = (id: string) => scene.globes.find((g) => g.id === id)!;
  expect(Math.hypot(at("inner").x - at("twin").x, at("inner").y - at("twin").y)).toBeGreaterThanOrEqual(PLANET * 2);
  expect(Math.hypot(scene.me!.x - scene.ship!.x, scene.me!.y - scene.ship!.y)).toBeGreaterThan(20);
  expect(scene.together).toBe(false);
});

test("in the ship there is one mark; out of reach there is none", () => {
  const aboard = layout({ ...sky, ship: { x: 45, y: 8855 } }, size);
  expect(aboard.together).toBe(true);
  expect(aboard.ship).toBeUndefined();
  const gone = layout({ bodies: sky.bodies }, size);
  expect(gone.me).toBeUndefined();
  expect(gone.ship).toBeUndefined();
});

test("a moon whose planet is not known stands alone, without a hint", () => {
  const { globes } = layout({ bodies: [{ id: "moon", x: 900, y: 8600 }] }, size);
  expect(globes).toHaveLength(1);
});

test("no circle for what does not keep its distance", () => {
  const seen = new Map<string, [number, number]>();
  expect(wanderers(seen, sky).size).toBe(0);
  const later = { bodies: [{ id: "outer", x: -12000, y: 0 }, sky.bodies[0]!] };
  expect([...wanderers(seen, later)]).toEqual(["outer"]);
  expect(layout(later, size, wanderers(seen, later)).orbits.map((o) => o.id)).toEqual(["inner"]);
});

test("names stay inside the panel", () => {
  const { globes } = layout(sky, size);
  const widths = Object.fromEntries(globes.map((g) => [g.id, 110]));
  for (const l of labels(globes, widths, size)) {
    const left = l.align === "left" ? l.x : l.align === "right" ? l.x - 110 : l.x - 55;
    expect(left).toBeGreaterThanOrEqual(0);
    expect(left + 110).toBeLessThanOrEqual(size.w);
  }
});

test("a planet the log does not name is not drawn", () => {
  const body = (id: string) => ({ id, name: id, state: "heard" as const, unread: false });
  expect(named(sky, { bodies: [body("home"), body("moon")] }).bodies.map((b) => b.id)).toEqual(["home", "moon"]);
  expect(named(sky, { bodies: [] })).toMatchObject({ bodies: [], me: sky.me });
});
