import type { Blip } from "@mods/gta-de";
import { expect, test } from "vitest";
import { ICONS, SPRAY, WAYPOINT } from "../data/blips.ts";
import { KINDS } from "../data/hunt.ts";
import { readTable } from "@mods/gta-de/testing";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { WEAPONS } from "../data/weapons.ts";
import { findMarker, marker, targetName } from "./markers.ts";
import { lastOutside } from "./outside.ts";
import { preview } from "./preview.ts";
import { START, step, ZOOMS } from "./zoom.ts";

const blip = (icon: number, kind = 4): Blip => ({ id: 1, x: 1, y: 2, z: 3, icon, kind, colour: 0 });

test("markers take the game's picture, else a dot", () => {
  expect(marker(blip(SPRAY)).icon).toBe("T_radar_spray_BC");
  expect(marker(blip(0))).toMatchObject({ icon: undefined, colour: "#e0a934" });
  expect(marker(blip(0, 2)).colour).not.toBe(marker(blip(0)).colour);
  expect(marker(blip(999)).icon).toBeUndefined();
  expect(findMarker({ x: 1, y: 2, kind: "tags" }).colour).toBe(KINDS.tags!.colour);
});
test("the target says what it is", () => {
  expect(targetName({ why: "spray", blip: blip(SPRAY), x: 0, y: 0 })).toContain("Spray");
});
test("zoom stays on its scale", () => {
  expect([step(0, -1), step(START, 1), step(ZOOMS.length - 1, 1)]).toEqual([0, START + 1, ZOOMS.length - 1]);
});

test("every picture the page names is one the helper takes along", () => {
  const file = join(import.meta.dirname, "../../game-src/game.c");
  const c = readFileSync(file, "utf8");
  for (const { art } of Object.values(ICONS)) if (art) expect(c).toContain(`TXD "${art}_BC"`);
  for (const { art } of Object.values(WEAPONS)) expect(c).toContain(`GUN "${art}_BC"`);
  for (const kind of Object.keys(KINDS)) expect(c).toContain(`{ "${kind}",`);
  for (const id of WAYPOINT) expect(ICONS[id]!.art).toBe("waypoint");
  expect(Object.keys(readTable(file).place)).toHaveLength(14);
});

test("a fixture's name opens its screen, and nothing else does", () => {
  expect(preview("?fixture=hunt-places")).toEqual({ tab: "hunt", places: true });
  expect(preview("?fixture=map-places")).toEqual({ tab: undefined, places: true });
  expect(preview("")).toEqual({ tab: undefined, places: undefined });
});

test("inside a building the last place outside stays, but not that of another save", () => {
  const [street, room] = [
    { x: 100, y: 200, z: 1 },
    { x: 2, y: 3, z: 999, inside: true },
  ];
  const out = lastOutside({}, street, true);
  const door = lastOutside(out, room, true);
  expect(door.show).toEqual({ ...street, inside: true });
  expect(lastOutside(door, room, true).show).toEqual(door.show);
  expect(lastOutside({}, room, true).show).toBeUndefined(); // the save was loaded inside
  // back to the menu: the old place stays in sight, dimmed; the next save starts in a room
  const menu = lastOutside(out, street, false);
  expect(menu.show).toEqual(street);
  const loaded = lastOutside(menu, street, true); // "playing" comes before the new place
  expect(lastOutside(loaded, room, true).show).toBeUndefined();
  expect(lastOutside(menu, undefined, true).show).toBeUndefined();
});
