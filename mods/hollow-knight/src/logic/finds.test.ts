import { expect, test } from "vitest";
import { GRUBS, SHARDS, VESSELS } from "../data/things.ts";
import type { Finds, MapState } from "../protocol.ts";
import { elsewhere, foundByArea, fromPeople, leftByArea, missing, spots } from "./finds.ts";

const none: Finds = {
  percent: 0,
  groups: [],
  grubs: [],
  shards: [],
  vessels: [],
  visited: ["TOWN", "GREEN_PATH", "CROSSROADS"],
  shardPieces: 0,
  vesselPieces: 0,
  grubGifts: 0,
  ore: 0,
  nail: 0,
  nailsmith: false,
  grubfather: false,
};
const all: Finds = { ...none, grubs: GRUBS.map((t) => t.id), shards: SHARDS.map((t) => t.id), vessels: VESSELS.map((t) => t.id) };

test("the counts the game has", () => {
  expect([GRUBS.length, SHARDS.length, VESSELS.length]).toEqual([46, 16, 9]);
  for (const list of [GRUBS, SHARDS, VESSELS]) expect(new Set(list.map((t) => t.id)).size).toBe(list.length);
});

test("this area comes first, places not visited are not named", () => {
  const areas = leftByArea(none, "GREEN_PATH");
  expect(areas.map((a) => a.zone)).toEqual(["GREEN_PATH", "TOWN", "CROSSROADS"]);
  expect(areas[0]).toMatchObject({ grub: 4, shard: 1, vessel: 1 });
  expect(elsewhere(none)).toBe(missing(none).filter((t) => t.zone).length - areas.reduce((n, a) => n + a.missing.length, 0));
});

test("a found thing is gone, a finished area too", () => {
  expect(leftByArea({ ...none, shards: ["Room_Bretta"] }, undefined).map((a) => a.zone)).not.toContain("TOWN");
  expect(leftByArea(all, "TOWN")).toEqual([]);
  expect(elsewhere(all)).toBe(0);
  expect(fromPeople(all)).toEqual([]);
});

test("one line per seller", () => {
  expect(fromPeople(none).filter((t) => t.kind === "shard")).toHaveLength(3);
});

test("only rooms on the player's own map are marked", () => {
  const room = { zone: "CITY", pic: "", color: "#fff", x: 0, y: 0, w: 1, h: 1, full: true };
  const map: MapState = { hasMap: true, quill: true, zones: ["CITY"], labels: [], pins: [], rooms: [{ ...room, id: "Ruins2_11" }] };
  expect(spots(none, map)).toHaveLength(3);
  expect(spots({ ...none, grubs: ["Ruins2_11:1"] }, map)).toHaveLength(2);
  expect(spots(none, { ...map, rooms: [] })).toEqual([]);
});

test("what was found is told by area, this one first, and adds up", () => {
  expect(foundByArea(none, "TOWN")).toEqual([]);
  expect(foundByArea({ ...none, shards: ["Room_Bretta"] }, undefined)).toEqual([{ zone: "TOWN", grub: 0, shard: 1, vessel: 0 }]);
  const areas = foundByArea(all, "GREEN_PATH");
  expect(areas[0]).toEqual({ zone: "GREEN_PATH", grub: 4, shard: 1, vessel: 1 });
  expect(areas.reduce((n, a) => n + a.grub + a.shard + a.vessel, 0)).toBe(46 + 16 + 9);
});
