// A game laid out like GTA III (native/test/apart.c): members instead of bits, floats, numbers of its own.
import { join } from "node:path";
import { test } from "vitest";
import { build, program, readTable, startGame, until, World } from "../native/test/world.ts";

const table = readTable(join(import.meta.dirname, "../native/test/apart.c"));
build(table); // here, so that no test's time limit includes the compiler
const world = () => new World(table).player({ at: [10, 20, 5], health: 60, wanted: 4 });

test.concurrent("stars hang on the person; blips have a member for each thing", async ({ expect, onTestFinished }) => {
  const g = await startGame(table, onTestFinished);
  g.run(
    world()
      .blip(0, { at: [1, 2, 0], icon: 8, type: 5 })
      .blip(1, { at: [3, 4, 0], display: 1 })
      .blip(2, { at: [-9, 9, 0], icon: 28, colour: 5, waypoint: true })
      .blip(3, { at: [5, 5, 0], type: 0 }),
  );
  await until(() =>
    expect(g.newest("blips").list).toEqual([
      { id: 0, x: 1, y: 2, z: 0, icon: 8, kind: 5, colour: 0 },
      { id: 2, x: -9, y: 9, z: 0, icon: 28, kind: 4, colour: 5, waypoint: true },
    ]),
  );
  expect(g.newest("status")).toMatchObject({ health: 60, wanted: 4 });
});

test.concurrent("found and total come from the game; places are floats", async ({ expect, onTestFinished }) => {
  const g = await startGame(table, onTestFinished);
  g.run(
    world()
      .record(0x40, 37)
      .record(0x44, 90)
      .number("F_RAMPAGE_MODEL", 1383)
      .number("F_RAMPAGES", 6)
      .number("F_RAMPAGES_TOTAL", 21)
      .number("F_JUMPS", 9)
      .pickup(0, 1321, 5, [100.4, -50.6, 7])
      .pickup(1, 1383, 3, [-8, 9, 1])
      .pickup(2, 1321, 5, [1, 1, 1], 1),
  );
  await until(() =>
    expect(g.newest("collect").groups).toEqual([
      { kind: "packages", total: 90, left: 1, found: 37, items: [[100, -51, 7]] },
      { kind: "rampages", total: 21, left: 1, found: 6, items: [[-8, 9, 1]] },
      { kind: "jumps", total: 20, found: 9, items: [] },
    ]),
  );
});

test.concurrent("without the model's number the pickups are not guessed", async ({ expect, onTestFinished }) => {
  const g = await startGame(table, onTestFinished, { exe: program(table, { F_RAMPAGE_MODEL: 0 }) });
  g.run(world().number("F_RAMPAGES", 6).pickup(1, 0, 3, [1, 1, 1]));
  await until(() => expect(g.newest("collect").groups[1]).toEqual({ kind: "rampages", total: 20, found: 6, items: [] }));
});

test.concurrent("the building is one number for the whole game", async ({ expect, onTestFinished }) => {
  const g = await startGame(table, onTestFinished);
  g.run(world());
  await until(() => expect(g.newest("player")).toEqual({ x: 10, y: 20, z: 5, heading: 0 }));
  g.run(world().number("F_AREA", 4));
  await until(() => expect(g.newest("player")).toMatchObject({ inside: true }));
});
