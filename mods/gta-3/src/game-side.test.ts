// The real helper with this game's own table (game-src/game.c), built for this machine and run against made-up memory
// laid out as the table says. It proves that table, helper and page agree; only the real game can prove the table.
import { join } from "node:path";
import { left } from "@mods/gta-de";
import { build, program, readTable, startGame, until, World } from "@mods/gta-de/testing";
import { checkBuilt, checkPort } from "@mods/cli/testing";
import { test } from "vitest";
import { pickTarget } from "./logic/blips.ts";
import { held } from "./logic/status.ts";

const table = readTable(join(import.meta.dirname, "../game-src/game.c"));
const mod = join(import.meta.dirname, "..");

test("the shipped helper was built from this source: run game-src/build.sh after changing it", () =>
  checkBuilt(mod, { folders: ["game-src"], shared: ["game-link/native", "packages/gta-de/native"], only: /^(?!.*\/test\/).*\.[ch]$/ }));
test("the port is the same on both sides", () => checkPort(mod, { file: "game-src/game.c", pattern: /\.port = (\d+)/ }));

build(table); // here, so that no test's time limit includes the compiler

test.concurrent("everything the page shows comes through", async ({ expect, onTestFinished }) => {
  const g = await startGame(table, onTestFinished);
  g.run(
    new World(table)
      .player({
        at: [1, 1, 1],
        health: 84.4,
        armour: 50,
        money: 48250,
        wanted: 2,
        slot: 3,
        weapons: [[3, 3, 27, 210]],
        car: { at: [1198, -431, 24], heading: 90, health: 782 },
      })
      .clock(22, 47, 0)
      .mission(false)
      .record(0x100, 37)
      .record(0x104, 100)
      .number("F_JUMPS", 9)
      .number("F_JUMPS_TOTAL", 20)
      .number("F_RAMPAGES", 6)
      .number("F_RAMPAGES_TOTAL", 20)
      .number("F_RAMPAGE_MODEL", 1383)
      .pickup(0, 1321, 5, [900, -400, 12])
      .pickup(1, 1383, 3, [1000, -500, 12])
      .blip(0, { at: [892, -308, 1], icon: 17 })
      .blip(1, { at: [908, -611, 1], waypoint: true }),
  );
  await until(() => expect(g.newest("collect").groups).toHaveLength(3));
  expect(g.newest("hello")).toMatchObject({ game: "gta-3", build: "1.0.113.21181", missing: [] });
  expect(g.newest("player")).toEqual({ x: 1198, y: -431, z: 24, heading: 90, vehicle: { health: 782 } });
  const status = g.newest("status");
  expect(status).toMatchObject({ health: 84, armour: 50, money: 48250, wanted: 2, clock: { h: 22, m: 47 }, mission: false });
  expect(held(status)).toEqual({ name: "Uzi", file: "uzi", ammo: "27 | 183" });
  expect(pickTarget(g.newest("blips").list, g.newest("player"))).toMatchObject({ x: 908, y: -611, waypoint: true });
  const groups = g.newest("collect").groups;
  expect(groups.map(left)).toEqual([63, 14, 11]);
  expect(groups.map((c: { items: unknown }) => c.items)).toEqual([[[900, -400, 12]], [[1000, -500, 12]], []]);
});

test.concurrent("a value that is not found in another version is left out, and named", async ({ expect, onTestFinished }) => {
  const g = await startGame(table, onTestFinished, { exe: program(table, { F_HOUR: 0, F_RAMPAGES: 0 }) });
  g.run(new World(table).player({ at: [5, 6, 7], money: 10 }));
  await until(() => expect(g.newest("status")).toMatchObject({ money: 10 }));
  expect(g.newest("status").clock).toBeUndefined();
  expect(g.newest("hello").missing).toEqual(["hour", "minute", "rampages", "rampages-total"]); // each pair shares its code
});
