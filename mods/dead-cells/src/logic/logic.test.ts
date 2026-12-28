import { expect, test } from "vitest";
import { planDoors, type Door } from "./doors.ts";
import { linkSide, mapView } from "./map-view.ts";
import { levelName, roomMark } from "./rooms.ts";

const doors: Door[] = [
  { name: "Ramparts", at: 481, when: "next" },
  { name: "Ossuary", at: 481, when: "next" },
  { name: "Stilt Village", at: 901, when: "later" },
];

test("doors with the same limit are one goal", () => {
  const plan = planDoors(doors, 346);
  expect(plan.target).toEqual({ names: ["Ramparts", "Ossuary"], at: 481, left: 135, near: true });
  expect(plan.others.map((d) => d.at)).toEqual([901]);
  expect(plan.missed).toEqual([]);
});

test("a door closes at its limit, and the next one becomes the goal", () => {
  expect(planDoors(doors, 480).target?.left).toBe(1);
  const plan = planDoors(doors, 481);
  expect(plan.target?.names).toEqual(["Stilt Village"]);
  expect(plan.missed[0]?.names).toEqual(["Ramparts", "Ossuary"]);
});

test("a biome reached through several doors is named once", () => {
  const forks: Door[] = [
    { name: "Stilt Village, Slumbering Sanctuary, Graveyard", at: 901, when: "later" },
    { name: "Stilt Village, Slumbering Sanctuary", at: 901, when: "later" },
  ];
  expect(planDoors(forks, 673).target?.names).toEqual(["Stilt Village", "Slumbering Sanctuary", "Graveyard"]);
});

test("no doors, no goal", () => {
  expect(planDoors([], 10)).toEqual({ target: undefined, others: [], missed: [] });
});

const box = { width: 460, height: 300 };
const room = (id: number, x: number, y: number, w: number, h: number) => ({ id, x, y, w, h });

test("a small map is centred, whole and not blown up", () => {
  const view = mapView([room(1, 100, 50, 30, 20)], { x: 110, y: 60 }, box, "near");
  expect(view).toMatchObject({ scale: 3, whole: true });
  expect(view.left + 100 * 3).toBe((460 - 90) / 2);
});

test("a big map follows the player but stops at its edges", () => {
  const rooms = [room(1, 0, 0, 40, 20), room(2, 400, 60, 40, 20)];
  const start = mapView(rooms, { x: 5, y: 5 }, box, "near");
  expect(start.whole).toBe(false);
  expect(start.left).toBe(16);
  const middle = mapView(rooms, { x: 220, y: 30 }, box, "near");
  expect(middle.left + 220 * middle.scale).toBe(230);
  const all = mapView(rooms, { x: 220, y: 30 }, box, "all");
  expect(all.whole).toBe(true);
  expect(all.left).toBeGreaterThanOrEqual(15.9);
  expect(all.left + 440 * all.scale).toBeLessThanOrEqual(444.1);
});

test("an empty map does not break the view", () => {
  expect(mapView([], undefined, box, "near").whole).toBe(true);
});

test("openings lead out through the nearest wall", () => {
  const r = room(1, 0, 0, 40, 20);
  expect(linkSide(r, 0, 12)).toBe("left");
  expect(linkSide(r, 39, 12)).toBe("right");
  expect(linkSide(r, 20, 0)).toBe("up");
  expect(linkSide(r, 20, 19)).toBe("down");
});

test("a mimic shop looks like a shop, and odd types are plain rooms", () => {
  expect(roomMark("ShopMimic")).toEqual(roomMark("Shop"));
  expect(roomMark("Combat")).toBeUndefined();
  expect(roomMark("constructor")).toBeUndefined();
  expect(["CursedTreasure", "TimedDoor", "Teleport", "Exit"].map((type) => roomMark(type, false)?.label)).toEqual([undefined, undefined, "Warp", "Exit"]);
  expect(["The Crown", "Ramparts"].map((name) => levelName(name, false))).toEqual([undefined, "Ramparts"]);
  expect(levelName("The Crown", true)).toBe("The Crown");
});
