// San Andreas' own table (game-src/game.c) in the shared helper, against made-up memory laid out as the table says.
// It shows that table and helper fit together, not that the real game looks like this.
import { join } from "node:path";
import { build, readTable, startGame, until, World } from "@mods/gta-de/testing";
import { checkBuilt, checkPort } from "@mods/cli/testing";
import { test } from "vitest";

const table = readTable(join(import.meta.dirname, "../game-src/game.c"));
const mod = join(import.meta.dirname, "..");

test("the shipped helper was built from this source: run game-src/build.sh after changing it", () =>
  checkBuilt(mod, { folders: ["game-src"], shared: ["game-link/native", "packages/gta-de/native"], only: /^(?!.*\/test\/).*\.[ch]$/ }));
test("the port is the same on both sides", () => checkPort(mod, { file: "game-src/game.c", pattern: /\.port = (\d+)/ }));

build(table); // here, so that no test's time limit includes the compiler

test.concurrent("reads a player, the guns, the clock, a mission and a waypoint", async ({ expect, onTestFinished }) => {
  const g = await startGame(table, onTestFinished);
  const w = new World(table)
    .player({
      at: [2495.5, -1687, 13.4],
      heading: 90,
      health: 86.4,
      maxHealth: 176,
      armour: 40,
      money: 12450,
      wanted: 3,
      slot: 5,
      weapons: [
        [0, 0, 1, 1],
        [2, 24, 7, 119],
        [5, 30, 30, 540],
      ],
    })
    .record(0x184, 120, 1)
    .clock(21, 40, 6)
    .mission(true)
    .blip(0, { at: [2065, -1831, 13], icon: 63 })
    .blip(7, { at: [1836, -1682, 0], icon: 41, waypoint: true });
  g.run(w);
  await until(() => expect(g.newest("blips")).toBeDefined());
  expect(g.newest("hello")).toMatchObject({ game: "gta-sa", missing: [] });
  expect(g.newest("player")).toEqual({ x: 2495.5, y: -1687, z: 13.4, heading: 90 });
  expect(g.newest("status")).toEqual({
    health: 86,
    maxHealth: 176,
    armour: 40,
    maxArmour: 120,
    money: 12450,
    wanted: 3,
    clock: { h: 21, m: 40, day: 6 },
    mission: true,
    slot: 5,
    weapons: [
      { slot: 0, type: 0, clip: 1, total: 1 },
      { slot: 2, type: 24, clip: 7, total: 119 },
      { slot: 5, type: 30, clip: 30, total: 540 },
    ],
  });
  expect(g.newest("blips").list).toMatchObject([{ icon: 63 }, { icon: 41, waypoint: true }]);
});

test.concurrent("four kinds to collect; a camera lying around is no snapshot", async ({ expect, onTestFinished }) => {
  const g = await startGame(table, onTestFinished);
  const w = new World(table).player({ at: [1, 2, 3], area: 5, car: { at: [100, 200, 3], heading: 180, health: 640 } });
  w.tag(0, [2000, -1500, 12], 0).tag(1, [2100, -1500, 12], 255);
  w.pickup(0, 1253, 20, [-2000, 100, 30]).pickup(1, 1253, 3, [0, 0, 5]).pickup(2, 954, 3, [2000, 1500, 10]).pickup(3, 953, 3, [100, -2500, -10]);
  g.run(w);
  await until(() => expect(g.newest("collect")).toBeDefined());
  expect(g.newest("player")).toMatchObject({ x: 100, y: 200, heading: 180, vehicle: { health: 640 } });
  expect(g.newest("collect").groups.map((c: { kind: string; left: number; items: number[][] }) => [c.kind, c.left, c.items[0]])).toEqual([
    ["tags", 1, [2000, -1500, 12]],
    ["snapshots", 1, [-2000, 100, 30]],
    ["horseshoes", 1, [2000, 1500, 10]],
    ["oysters", 1, [100, -2500, -10]],
  ]);
});
