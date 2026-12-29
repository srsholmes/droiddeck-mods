import { expect, test } from "vitest";
import type { Blip } from "../protocol.ts";
import { checks } from "./checks.ts";
import { bearing, compass, glide, metres } from "./geo.ts";
import { left, nearestLeft } from "./hunt.ts";
import { road } from "./road.ts";
import { target } from "./target.ts";
import { bullets, day, dollars, time } from "./words.ts";

const blip = (x: number, icon: number, o: Partial<Blip> = {}): Blip => ({ id: x, x, y: 0, z: 0, icon, kind: 4, colour: 0, ...o });
const me = { x: 0, y: 0 };

test("directions run clockwise from north", () => {
  expect(bearing(me, { x: 0, y: 5 })).toBe(0);
  expect(bearing(me, { x: 5, y: 0 })).toBe(90);
  expect(bearing(me, { x: -5, y: 0 })).toBe(270);
  expect([compass(350), compass(44), compass(-90)]).toEqual(["north", "north-east", "west"]);
});
test("distances are rounded to what helps", () => {
  expect([3, 83, 994, 996, 1249].map(metres)).toEqual(["here", "80 m", "990 m", "1.0 km", "1.2 km"]);
});
test("glides between messages, turns the short way, jumps over a teleport", () => {
  expect(glide({ x: 0, y: 0, heading: 350 }, { x: 10, y: 20, heading: 10 }, 0.5)).toEqual({ x: 5, y: 10, heading: 0 });
  expect(glide({ x: 0, y: 0 }, { x: 900, y: 0, heading: 5 }, 0.1)).toEqual({ x: 900, y: 0, heading: 5 });
  expect(glide({ x: 0, y: 0, heading: 5 }, { x: 10, y: 0 }, 0.5)).toEqual({ x: 5, y: 0 });
});

test("one target: the waypoint, then the mission; with stars the spray shop, only when asked", () => {
  const mission = blip(10, 0);
  const way = blip(500, 41, { waypoint: true });
  const [far, near] = [blip(-900, 63), blip(300, 63)];
  const all = [mission, way, far, near];
  expect(target(all, me, 1, 63, true)).toMatchObject({ why: "spray", blip: near });
  expect(target(all, me, 1, 63)).toMatchObject({ why: "waypoint", blip: way });
  expect(target([mission, far, near], me, 5, 63)).toMatchObject({ why: "mission", blip: mission });
  expect(target(all, me, 0, 63, true)).toMatchObject({ why: "waypoint", blip: way });
  expect(target(all, me, undefined, 63, true)?.why).toBe("waypoint");
  expect(target([mission, way], me, 3, 63, true)?.why).toBe("waypoint");
  expect(target([mission, blip(5, 25)], me, 0, 63)).toMatchObject({ why: "mission", blip: mission });
  expect(target([blip(5, 25)], me, 0, 63)).toBeUndefined();
});

test("what is left: nearest first, only the kinds asked for", () => {
  const groups = [
    {
      kind: "tags",
      total: 100,
      items: [
        [0, 300, 1],
        [100, 0, 2],
      ] as [number, number, number][],
      left: 2,
    },
    { kind: "oysters", total: 50, items: [[1, 1, 0]] as [number, number, number][] },
  ];
  expect(nearestLeft(groups, me, new Set(["tags"]), 5)).toMatchObject([
    { x: 100, metres: 100, way: "east" },
    { y: 300, way: "north" },
  ]);
  expect(nearestLeft(groups, me, new Set(["tags", "oysters"]), 1)).toMatchObject([{ kind: "oysters" }]);
  expect(groups.map(left)).toEqual([2, undefined]);
  expect(left({ kind: "jumps", total: 32, found: 5, items: [] })).toBe(27);
  expect(left({ kind: "packages", total: 100, found: 34, left: 3, items: [] })).toBe(66); // not all are laid out yet
});

test("the road into the game", () => {
  const marks = (...a: Parameters<typeof road>) =>
    road(...a)
      .stops.map((s) => s.mark)
      .join(" ");
  expect(marks("waiting", undefined, "SA")).toBe("now todo todo todo");
  expect(marks("connected", { at: "launcher" }, "SA")).toBe("done now todo todo");
  expect(marks("connected", { at: "menu" }, "SA")).toBe("done done done now");
  expect(road("connected", { at: "playing" }, "SA")).toMatchObject({ live: true });
  expect(road("stale", { at: "playing" }, "SA").live).toBe(false);
  expect(road("connected", { at: "stopped", why: "reading is too slow" }, "SA")).toMatchObject({
    live: false,
    text: expect.stringContaining("Reading is too slow. "),
  });
  expect(road("connected", { at: "unsupported" }, "SA").text).toContain("log.txt");
});

test("words", () => {
  expect([dollars(12450), dollars(-50)]).toEqual(["$12,450", "-$50"]);
  expect([time({ h: 7, m: 5 }), day({ h: 7, m: 5, day: 1 }), day({ h: 7, m: 5 })]).toEqual(["07:05", "Sunday", undefined]);
  expect([bullets({ clip: 17, total: 120 }), bullets({ clip: 0, total: 0 }), bullets({ clip: 5, total: 3 })]).toEqual([
    { clip: 17, rest: 103 },
    undefined,
    { clip: 3, rest: 0 },
  ]);
});

test("what works, and why the rest does not", () => {
  const hello = { game: "gta-sa" as const, helper: "0.1.0", build: "1", missing: ["radar"] };
  const seen = { player: true, status: true, blips: false, collect: false };
  const of = (...a: Parameters<typeof checks>) => Object.fromEntries(checks(...a).map((c) => [c.name, c.note ?? c.state]));
  expect(of(hello, { at: "playing" }, { map: "failed", mapWhy: "no pak", art: "ready" }, seen)).toEqual({
    "Your place": "yes",
    Status: "yes",
    Markers: "can't be read in this version",
    Collectibles: "nothing came",
    "The game's map": "no pak",
    "The game's pictures": "yes",
  });
  expect(of(undefined, undefined, undefined, { player: false, status: false, blips: false, collect: false }).Markers).toBe("wait");
  // the helper gave the markers up: it takes them back with an empty list and names the radar
  expect(of(hello, { at: "playing" }, undefined, { ...seen, blips: true }).Markers).toBe("can't be read in this version");
  // counters still arrive when the pickups themselves can't be read
  const some = of({ ...hello, missing: ["pickups", "rampages", "hour"] }, { at: "playing" }, undefined, { ...seen, blips: true, collect: true });
  expect(some).toMatchObject({
    Markers: "yes",
    Collectibles: "some can't be read in this version: pickups",
    "Other values": "not found in this version: rampages, hour",
  });
});
