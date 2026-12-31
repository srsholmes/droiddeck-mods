// The same reader while levels come and go. In a file of its own so that both run at the same time.
import { expect, test } from "vitest";
import { until } from "@mods/cli/testing";
import { build, last, start, WORLD } from "../game-src/test/reader.ts";

build();
const LONG = { timeout: 40_000 };
const PARTS = ["goals", "place", "weapons", "genes", "kits"];

test.concurrent("the menu, the add-on and the trials around the story", LONG, async ({ onTestFinished }) => {
  const { newest, run, stage } = await start(onTestFinished);
  run({ ...WORLD, level: "Entry" });
  await stage("menu");
  for (const level of ["Minerva_Somewhere", "dlcA_one", "GhettoMarket"]) {
    run({ ...WORLD, level });
    await stage("other");
    for (const topic of ["vitals", ...PARTS]) expect(newest(topic)).toBeUndefined();
    run({ ...WORLD, level: "Entry" });
    await stage("menu");
  }
});

test.concurrent("menu, a level, a loading screen, another save at the same place in memory, the menu", LONG, async ({ onTestFinished }) => {
  const { newest, run, stage, lines } = await start(onTestFinished);
  run({ player: false });
  await stage("menu");
  run(WORLD);
  await stage("playing");
  await until(() => expect(newest("genes")).toBeDefined(), 20_000);
  const before = last(lines).session;
  run({ player: false });
  await stage("loading");
  expect(newest("vitals").dollars).toBe(86);
  run({ ...WORLD, dollars: 5, genes: [], otherNames: true });
  await stage("playing");
  await until(() => expect(newest("genes")).toMatchObject({ list: [] }), 20_000);
  expect(last(lines).session).not.toBe(before);
  run({ player: false });
  await stage("menu");
});

test.concurrent("a load that nobody saw is noticed by the level's clock, and by the level", LONG, async ({ onTestFinished }) => {
  const { run, stage, lines, newest } = await start(onTestFinished);
  run({ ...WORLD, time: 500 });
  await stage("playing");
  await until(() => expect(last(lines).topics).toContain("vitals"));
  const first = last(lines).session;
  run({ ...WORLD, time: 20 });
  await until(() => expect(last(lines).session).not.toBe(first), 8000);
  const second = last(lines).session;
  run({ ...WORLD, time: 30, level: "Lighthouse", otherNames: true });
  await until(() => expect(last(lines).session).not.toBe(second), 8000);
  await until(() => expect(newest("place")?.level).toBe("Lighthouse"), 20_000);
});

test.concurrent("a pointer to nothing, or to something else, is waited out", LONG, async ({ onTestFinished }) => {
  const { run, stage, newest } = await start(onTestFinished);
  run({ dangling: true });
  await stage("menu");
  run({ ...WORLD, player: "Pawn" });
  await new Promise((r) => setTimeout(r, 1500));
  expect(newest("status")).toEqual({ stage: "menu" });
  run(WORLD);
  await stage("playing");
});

test.concurrent("the first seconds, before the player has a bag or goals, are no failure", LONG, async ({ onTestFinished }) => {
  const { run, stage, newest } = await start(onTestFinished);
  run({ ...WORLD, bare: true });
  await stage("playing");
  await until(() => expect(newest("place")).toBeDefined(), 12_000);
  await new Promise((r) => setTimeout(r, 4000));
  expect(newest("steps")).toMatchObject({ goals: "waiting", weapons: "waiting", genes: "waiting" });
  run(WORLD);
  await until(() => expect(newest("steps")).toMatchObject({ goals: "ok", weapons: "ok", genes: "ok" }), 20_000);
});

test.concurrent("a bag that can't be read costs the weapons, and the next level tries again", LONG, async ({ onTestFinished }) => {
  const { run, newest } = await start(onTestFinished);
  run({ ...WORLD, bagGone: true });
  await until(() => expect(newest("steps")).toMatchObject({ weapons: "failed", goals: "ok", note: "the weapons could not be read" }), 25_000);
  run({ ...WORLD, level: "Lighthouse" });
  await until(() => expect(newest("steps")).toMatchObject({ weapons: "ok" }), 20_000);
});

test.concurrent("the game closes, and starts once more", LONG, async ({ onTestFinished }) => {
  const { run, quit, stage, lines } = await start(onTestFinished);
  run(WORLD);
  await stage("playing");
  quit();
  await stage("starting");
  expect(last(lines).topics).not.toContain("vitals");
  run(WORLD);
  await stage("playing");
});
