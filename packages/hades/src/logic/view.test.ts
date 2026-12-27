import { expect, test } from "vitest";
import { run } from "./sample.ts";
import { SETTLE_MS, ViewPicker, type Moment } from "./view.ts";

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
