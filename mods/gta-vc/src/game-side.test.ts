// The helper with Vice City's own table, against made-up memory laid out the way the table says.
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
const PACKAGE = 6;

test.concurrent("place, status, guns, markers and counts arrive as the page expects them", async ({ expect, onTestFinished }) => {
  const g = await startGame(table, onTestFinished);
  const w = new World(table).player({
    at: [205, -1330, 11],
    heading: 90,
    health: 86,
    armour: 40,
    money: 12450,
    wanted: 3,
    slot: 3,
    weapons: [[3, 17, 17, 137]],
    car: { at: [210, -1335, 11], heading: 180, health: 870 },
  });
  w.record(0xf8, 34).record(0xfc, 100).record(0x197, 100, 1).record(0x198, 100, 1).clock(19, 42, 0).mission(true);
  w.number("F_RAMPAGES", 7).number("F_RAMPAGES_TOTAL", 35).number("F_JUMPS", 11).number("F_JUMPS_TOTAL", 36);
  w.blip(0, { at: [-10, -1260, 0], icon: 27 }).blip(1, { at: [420, -1010, 0], icon: 40, waypoint: true });
  // 1: taken; 2: another kind of pickup
  w.pickup(0, 0x222, PACKAGE, [0.4, 25.6, 9]).pickup(1, 0x222, PACKAGE, [5, 5, 5], 1).pickup(2, 0x222, 2, [6, 6, 6]);
  g.run(w);
  await until(() => expect(g.newest("collect")).toBeDefined());
  expect(g.newest("hello")).toMatchObject({ game: "gta-vc", missing: [] });
  expect(g.newest("player")).toEqual({ x: 210, y: -1335, z: 11, heading: 180, vehicle: { health: 870 } });
  const status = g.newest("status");
  expect(status).toMatchObject({
    health: 86,
    armour: 40,
    maxHealth: 100,
    maxArmour: 100,
    money: 12450,
    wanted: 3,
    clock: { h: 19, m: 42 },
    mission: true,
    slot: 3,
  });
  expect(status.weapons).toContainEqual({ slot: 3, type: 17, clip: 17, total: 137 });
  expect(g.newest("blips").list).toMatchObject([
    { x: -10, y: -1260, icon: 27, kind: 4 },
    { x: 420, y: -1010, icon: 40, waypoint: true },
  ]);
  expect(g.newest("collect").groups).toMatchObject([
    { kind: "packages", total: 100, found: 34, left: 1, items: [[0, 26, 9]] },
    { kind: "rampages", total: 35, found: 7, items: [] },
    { kind: "jumps", total: 36, found: 11, items: [] },
  ]);
});

test.concurrent("inside a building it says so", async ({ expect, onTestFinished }) => {
  const g = await startGame(table, onTestFinished);
  g.run(new World(table).player({ at: [1, 2, 3] }).number("F_AREA", 4));
  await until(() => expect(g.newest("player")).toMatchObject({ inside: true }));
});
