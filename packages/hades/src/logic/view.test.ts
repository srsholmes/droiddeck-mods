import { expect, test } from "vitest";
import { run } from "./sample.ts";
import { SETTLE_MS, ViewPicker, wantedView, type Moment } from "./view.ts";

const base: Moment = { run: run([], { room: "A" }) };
const doors = { exits: [{ id: "1", hidden: false, elite: false, also: [] }] };

test("offers and fights show at once, everything else waits until it settles", () => {
  const p = new ViewPicker();
  expect(p.update({}, 0)).toBe("idle");
  expect(p.update(base, 10)).toBe("run");
  expect(p.update({ ...base, doors }, 100)).toBe("run");
  expect(p.settlesAt).toBe(100 + SETTLE_MS);
  expect(p.update({ ...base, doors }, 100 + SETTLE_MS)).toBe("doors");
  expect(p.update({ ...base, doors, offer: { open: true, options: [] } }, 900)).toBe("offer");
  expect(p.update({ ...base, boss: { list: [{ id: "x", frac: 1, marks: [], immune: false }] } }, 901)).toBe("fight");
});

test("a tapped tab stays until the room changes or something urgent happens", () => {
  const p = new ViewPicker();
  p.update(base, 0);
  p.tap("build");
  expect(p.update({ ...base, doors }, 5000)).toBe("build");
  expect(p.update({ run: run([], { room: "B" }) }, 5001)).not.toBe("build");
  p.tap("boss");
  expect(p.update(base, 5002)).toBeDefined();
  p.tap("boss");
  expect(p.update({ ...base, offer: { open: true, options: [] } }, 5003)).toBe("offer");
});

test("tapping the held tab again goes back to automatic", () => {
  const p = new ViewPicker();
  p.update(base, 0);
  p.tap("build");
  expect(p.isHeld).toBe(true);
  p.tap("build");
  expect(p.isHeld).toBe(false);
  expect(p.tab(base)).toBe("now");
});

test("a door that leads to the boss shows the boss", () => {
  expect(new ViewPicker().update({ ...base, doors: { exits: [{ ...doors.exits[0]!, kind: "boss" }] } }, 0)).toBe("nextBoss");
});

test("doors that say nothing leave the run on the page", () => {
  const door = (e: object) => ({ id: "1", hidden: false, elite: false, also: [], ...e });
  const view = (...exits: ReturnType<typeof door>[]) => wantedView({ ...base, doors: { exits } });
  expect(view(door({ kind: "city" }), door({ kind: "side" }))).toBe("run");
  expect(view(door({ hidden: true }), door({ hidden: true }))).toBe("run");
  expect(view(door({ kind: "exit" }))).toBe("run");
  expect(view(door({ kind: "city" }), door({ kind: "side", reward: "MaxHealthDrop" }))).toBe("doors");
  expect(view(door({ kind: "shop" }))).toBe("doors");
  expect(view(door({ kind: "boss" }))).toBe("nextBoss");
});

test("without hints a boss is not announced, only shown while it is fought; the switch answers at once", () => {
  const p = new ViewPicker();
  const boss = { ...base, doors: { exits: [{ ...doors.exits[0]!, kind: "boss" }] } };
  expect(p.update(boss, 0, false)).toBe("run");
  p.tap("setup");
  expect(p.update(boss, 1, false)).toBe("setup");
  p.update(boss, 2, true);
  p.tap("now");
  expect(p.update(boss, 3, true)).toBe("nextBoss");
  const fight = { ...base, boss: { list: [{ id: "x", frac: 1, marks: [], immune: false }] } };
  expect(p.update(fight, 4, false)).toBe("fight");
  expect(p.tab(fight)).toBe("now");
});
