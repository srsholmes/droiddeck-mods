import { expect, test } from "vitest";
import type { Bag, Bosses, Makeable, Me, Status, World } from "../protocol.ts";
import { ammoSlots, bagNotes, coins, cornerCount } from "./bag.ts";
import { clockText, darkness } from "./clock.ts";
import { groupCraft, upgrade } from "./craft.ts";
import { live } from "./live.ts";
import { clampCenter, piecesInView, wayTo, within } from "./map.ts";
import { bossList, nextBoss, readiness } from "./next.ts";
import { BOSSES } from "../data/bosses.ts";

const best = { pick: 55, axe: 50, hammer: 0, head: 5, body: 6, legs: 5 };
const slot = (s: number, more: object = {}) => ({ s, id: 1, n: `item ${s}`, c: 1, r: 0, k: "other" as const, ...more });
const bag = (slots: Bag["slots"], more: Partial<Bag> = {}): Bag => ({ slots, selected: 0, free: 20, coins: 0, best, ...more });
const make = (more: Partial<Makeable>): Makeable => ({ id: 1, n: "x", r: 0, k: "other", c: 1, times: 1, needs: [], ...more });

test("map: only pieces the view touches, in the right place", () => {
  const map = { size: 600, columns: 14, pieces: { "0": 1, "15": 7, "55": 2 } };
  expect(piecesInView(map, { x: 700, y: 700 }, 1, 100, 100)).toEqual([{ key: "15", x: 600, y: 600, file: "15.png?v=7" }]);
  expect(piecesInView(map, { x: 600, y: 600 }, 1, 100, 100).map((p) => p.key)).toEqual(["0", "15"]);
});

test("map: stays in the world and speaks plainly", () => {
  expect(clampCenter({ x: -5, y: 1300.4 }, { w: 4200, h: 1200 })).toEqual({ x: 0, y: 1200 });
  expect(wayTo({ x: 100, y: 100 }, { x: 60, y: 180 })).toBe("40 tiles left, 80 down");
  expect(wayTo({ x: 100, y: 100 }, { x: 101, y: 90 })).toBe("10 tiles up");
  expect(wayTo({ x: 100, y: 100 }, { x: 102, y: 99 })).toBe("right here");
});

test("bag: what is missing comes first, spare weapons do not count", () => {
  const notes = bagNotes(
    bag(
      [slot(0, { ammo: { c: 0 } }), slot(1, { ammo: { c: 30, id: 40, n: "Arrow" } }), slot(20, { ammo: { c: 0 } }), slot(30, { k: "heal", c: 9, gives: 50 })],
      { potionWait: 12 },
    ),
  );
  expect(notes.map((n) => [n.text, n.tone])).toEqual([
    ["no ammo", "bad"],
    ["30 left", "low"],
    ["9, ready in 12s", "fine"],
    ["20 free", "fine"],
  ]);
  expect(bagNotes(bag([], { free: 0 })).map((n) => n.text)).toEqual(["no healing", "bag full"]);
});

test("bag: all four ammo slots", () => {
  expect(ammoSlots(bag([9, 53, 54, 55, 56, 57].map((s) => slot(s)))).map((s) => s.s)).toEqual([54, 55, 56, 57]);
});

test("bag: corner numbers and coins", () => {
  expect(cornerCount(slot(0, { ammo: { c: 0 } }))).toBe(0);
  expect(cornerCount(slot(0))).toBeUndefined();
  const plain = (copper: number) => coins(copper).map((coin) => `${coin.c} ${coin.n}`);
  expect(plain(1_234_567)).toEqual(["1 Platinum", "23 Gold"]);
  expect(plain(105)).toEqual(["1 Silver", "5 Copper"]);
  expect(plain(0)).toEqual(["0 Copper"]);
});

test("craft: an upgrade beats the same kind of thing only", () => {
  expect(upgrade(make({ place: "head", defense: 8 }), best)).toBe("defence 5 → 8");
  expect(upgrade(make({ place: "head", defense: 5 }), best)).toBeUndefined();
  expect(upgrade(make({ pick: 100 }), best)).toBe("pickaxe 55% → 100%");
  expect(upgrade(make({ damage: 90, k: "weapon" }), best)).toBeUndefined();
  expect(upgrade(make({ pick: 100 }), undefined)).toBeUndefined();
});

test("craft: every item is in one group, unknown kinds too", () => {
  const groups = groupCraft([make({ id: 1, pick: 99, k: "tool" }), make({ id: 2, k: "block" }), make({ id: 3, k: "new kind" })], best);
  expect(groups.map((g) => [g.title, g.items.map((i) => i.item.id)])).toEqual([
    ["Better than yours", [1]],
    ["Materials", [3]],
    ["Building", [2]],
  ]);
});

const none: Bosses = { beaten: [], met: [], crimson: false };
test("next: a boss not met stays unnamed until asked", () => {
  expect(bossList(none, false).some((b) => b.known)).toBe(false);
  expect(bossList(none, true).every((b) => b.known)).toBe(true);
  expect(
    bossList({ ...none, met: ["eye"] }, false)
      .filter((b) => b.known)
      .map((b) => b.boss.id),
  ).toEqual(["eye"]);
});

test("next: in order, hard ones only in a hard world, and an end", () => {
  const early = BOSSES.filter((b) => !b.hard).map((b) => b.id);
  expect(nextBoss(bossList({ ...none, beaten: ["king-slime"] }, false), false)?.boss.id).toBe("eye");
  expect(nextBoss(bossList({ ...none, beaten: early }, false), false)).toBeUndefined();
  expect(nextBoss(bossList({ ...none, beaten: early }, false), true)?.boss.id).toBe("queen-slime");
  expect(nextBoss(bossList({ ...none, beaten: BOSSES.map((b) => b.id) }, false), true)).toBeUndefined();
  expect(bossList({ ...none, crimson: true }, true)[2]?.boss.name).toBe("Brain of Cthulhu");
});

test("next: numbers the game did not send are left out", () => {
  const me = { lifeMax: 200, defense: 9 } as Me;
  expect(readiness(BOSSES[1]!, me, undefined)).toEqual([
    { label: "Most life", have: 200, want: 200, ok: true },
    { label: "Defence", have: 9, want: 10, ok: false },
  ]);
  expect(readiness(BOSSES[1]!, undefined, bag([])).map((c) => c.label)).toEqual(["Healing"]);
});

test("clock: only as exact as the watch", () => {
  const world = (watch: number, minutes?: number, day = true) => ({ watch, minutes, day }) as World;
  expect(clockText(world(0, 754), false)).toBeUndefined();
  expect(clockText(world(0, 754), true)).toBe("12:34");
  expect(clockText(world(1, 754), false)).toBe("12:00");
  expect(clockText(world(2, 754), false)).toBe("12:30");
  expect(clockText(world(3, 754), false)).toBe("12:34");
  expect(clockText(world(3), true)).toBeUndefined();
  expect(darkness(world(0, 720))).toBe(0);
  expect(darkness(world(0, 0, false))).toBe(1);
  expect(darkness(world(0, 1171, false))).toBe(0.35);
});

test("only what still works and belongs to this game counts as live", () => {
  const status = (more: Partial<Status> = {}): Status => ({ stage: "playing", multiplayer: false, parts: { me: "ok", town: "ok" }, slowestMs: 1, ...more });
  const town = { people: [], waiting: [] };
  expect(live("town", town, status())).toBe(town);
  // Single player first, then a server in the same session: the old world's people are still in the last message.
  expect(live("town", town, status({ multiplayer: true }))).toBeUndefined();
  expect(live("bosses", none, status({ multiplayer: true }))).toBeUndefined();
  expect(live("me", {}, status({ multiplayer: true }))).toEqual({});
  expect(live("me", {}, status({ parts: { me: "off" } }))).toBeUndefined();
  expect(live("me", {}, undefined)).toEqual({});
});

test("a slow drag, in steps of less than a tile, still moves the map", () => {
  const world = { w: 4200, h: 1200 };
  let at = { x: 100, y: 1199.5 };
  for (let step = 0; step < 20; step++) at = within({ x: at.x + 0.25, y: at.y + 0.25 }, world);
  expect(at).toEqual({ x: 105, y: 1200 });
});
