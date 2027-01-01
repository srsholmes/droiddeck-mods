// The shared parts of the helpers in C, built for this machine, with a toy game.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as v from "valibot";
import { beforeAll, expect, onTestFinished, test } from "vitest";
import { defineProtocol } from "@mods/kit";
import { buildNative, memoryFile, replaceFile, startHelper, until } from "@mods/cli/testing";

const here = import.meta.dirname;
const text = v.optional(v.string());
const number = v.optional(v.number());
const protocol = defineProtocol({
  version: 1,
  topics: {
    hello: v.object({ again: v.number(), dirs: v.number(), file: v.number() }),
    steps: v.object({ attached: v.string(), number: v.string(), calls: number, kb: number, slowest: number, note: text }),
    state: v.object({ n: v.number(), big: v.number(), name: v.string() }),
  },
});

let program: string;
let writer: string;
let stay: string;
beforeAll(() => {
  program = buildNative([join(here, "toy.c")], ["-DSLOW_WINDOW_MS=400u"]);
  writer = buildNative([join(here, "toy.c")], ["-DHELPER_WRITES"]);
  stay = join(mkdtempSync(join(tmpdir(), "stay-")), "stay");
  execFileSync("cc", ["-Wall", "-Wextra", "-Werror", join(here, "stay.c"), join(here, "../stay.c"), "-o", stay]);
}, 60_000);

async function start(env: Record<string, string> = {}, refuse = false, built = program) {
  const work = mkdtempSync(join(tmpdir(), "toy-"));
  mkdirSync(join(work, "game/data"), { recursive: true });
  writeFileSync(join(work, "game/data/file.bin"), "seven b");
  const memory = join(work, "memory");
  const helper = await startHelper({ program: built, args: (port) => [memory, join(work, "game"), work, String(port)], env, protocol, refuse });
  onTestFinished(() => (helper.stop(), rmSync(work, { recursive: true, force: true })));
  return { ...helper, run: (n: number, options = {}) => replaceFile(memory, toy(n, options)), quit: () => rmSync(memory) };
}

function toy(n: number, { stamp = 0x1234, base = 0x400000, name = 'a "b"\n' } = {}) {
  const exe = Buffer.alloc(0x200);
  exe.write("MZ");
  exe.writeUInt32LE(0x80, 0x3c);
  exe.writeUInt32LE(0x4550, 0x80);
  exe.writeUInt32LE(stamp, 0x88);
  exe.writeUInt32LE(0x20000, 0xd0);
  const state = Buffer.alloc(0x20);
  state.writeUInt32LE(n);
  state.write(name, 4);
  const big = Buffer.alloc(70000);
  big[0] = 1;
  big[69999] = 2;
  return memoryFile([
    [base, exe],
    [base + 0x1000, state],
    [base + 0x2000, big],
  ]);
}

test("sends the token, then every topic in order, and only what changed after that", async () => {
  const g = await start();
  g.run(5);
  await until(() => expect(g.newest("state")).toMatchObject({ n: 5, big: 1, name: 'a \\"b\\"'.replaceAll("\\", "") }));
  expect(g.lines[0]).toBe("secret");
  expect(JSON.parse(g.lines[1]!)).toMatchObject({ t: "hello", v: 1, seq: 1, again: 0, dirs: 1, file: 7 });
  const sent = () => g.lines.filter((l) => l.includes('"t":"state"')).length;
  await new Promise((r) => setTimeout(r, 700));
  expect(sent()).toBe(1);
  g.run(6);
  await until(() => expect(g.newest("state")).toMatchObject({ n: 6 }));
  await until(() => expect(g.lines.at(-1)).toContain('"t":"beat"'));
  const seqs = g.lines.slice(1).map((l) => JSON.parse(l).seq);
  expect(seqs).toEqual(seqs.map((_, i) => i + 1));
});

test("sends everything again on a new connection", async () => {
  const g = await start();
  g.run(5);
  await until(() => expect(g.newest("state")).toBeTruthy());
  const before = g.lines.length;
  g.hangUp();
  await until(() => {
    const topics = g.lines.slice(before + 1).map((l) => JSON.parse(l).t);
    expect(g.lines.lastIndexOf("secret")).toBeGreaterThan(0);
    expect(topics.slice(-3)).toEqual(["hello", "steps", "state"]);
  });
});

test("a closed game starts a new session, without the old state", async () => {
  const g = await start(); // the game comes later, so "waiting" has been told once already
  await until(() => expect(g.newest("steps")).toMatchObject({ attached: "waiting" }));
  g.run(5);
  await until(() => expect(g.newest("state")).toBeTruthy());
  const session = JSON.parse(g.lines[1]!).session;
  g.quit();
  await until(() => {
    expect(JSON.parse(g.lines.at(-1)!).session).not.toBe(session);
    expect(g.newest("steps")).toMatchObject({ attached: "waiting" });
  });
  g.hangUp();
  const before = g.lines.length;
  await until(() => expect(g.lines.slice(before + 1).join()).toContain('"t":"steps"'));
  expect(g.lines.slice(before + 1).join()).not.toContain('"t":"state"');
});

test("another build is not read", async () => {
  const g = await start();
  g.run(5, { stamp: 9 });
  await until(() => expect(g.newest("steps")).toMatchObject({ attached: "failed", note: "another build" }));
  expect(g.newest("state")).toBeUndefined();
});

test("modules are found where the test puts them", async () => {
  const g = await start({ MODULES: "Other.dll=10000000,Toy.exe=900000" });
  g.run(8, { base: 0x900000 });
  await until(() => expect(g.newest("state")).toMatchObject({ n: 8 }));
});

test("reads that take too long are given up, and the page is told", async () => {
  const g = await start({ SLOW_MS: "60" });
  g.run(5);
  await until(() => expect(g.newest("steps")?.note).toContain("too slow"));
});

test("stays within the budget: ten reads in half a second", async () => {
  const g = await start();
  g.run(5);
  await until(() => expect(g.newest("steps")?.calls).toBeGreaterThan(0));
  expect(g.newest("steps").calls).toBeLessThanOrEqual(30); // two windows a second, and one that began before
});

const line = (name: string, args: string) => `{"c":"${name}","v":1,"id":1,"args":${args}}`;

test("a helper built to write does what the page asks and nothing else", async () => {
  const g = await start({}, false, writer);
  g.run(5, { name: "old" });
  await until(() => expect(g.newest("state")).toMatchObject({ name: "old" }));
  g.send([line("other", '{"to":"new"}'), line("name", '{"to":"new!"}'), "x".repeat(300) + line("name", '{"to":"new"}'), "nonsense", ""].join("\n"));
  await new Promise((r) => setTimeout(r, 300));
  expect(g.newest("state")).toMatchObject({ name: "old" });
  g.send(line("name", '{"to":"new"}'));
  await until(() => expect(g.newest("state")).toMatchObject({ name: "new" }));
});

test("without that it hears nothing", async () => {
  const g = await start();
  g.run(5, { name: "old" });
  await until(() => expect(g.newest("state")).toBeTruthy());
  g.send(line("name", '{"to":"new"}'));
  await new Promise((r) => setTimeout(r, 300));
  expect(g.newest("state")).toMatchObject({ name: "old" });
});

test("a token that is refused is tried ever less often", async () => {
  const g = await start({}, true);
  await until(() => expect(g.connections()).toBeGreaterThanOrEqual(2));
  expect(g.connections()).toBeLessThan(5);
});

test("the starter stays as long as Steam must think the game runs", () => {
  const leaves = (...v: number[]) => execFileSync(stay, v.map(String), { encoding: "utf8" });
  // started directly: its own programs count. Launcher 0-100, then the game 110-500: the gap does not end it
  expect(leaves(0, 100, 110, 500, 0, 100)).toBe("116 gone"); // the game is not among the watched
  expect(leaves(0, 100, 0, 500, 0, 500)).toBe("516 gone");
  expect(leaves(0, 2, 0, 0, 0, 30000)).toBe("stays");
  // through another launcher: that goes away while the game runs, and may still run after it
  expect(leaves(1, 5, 300, 900, 10, 250)).toBe("916 gone");
  expect(leaves(1, 5, 300, 900, 10, 9000)).toBe("916 gone");
  expect(leaves(1, 30000, 300, 900, 10, 250)).toBe("990 gone"); // the program we started hangs
  expect(leaves(1, 5, 0, 0, 10, 60)).toBe("600 never came");
  expect(leaves(1, 5, 0, 0, 10, 700)).toBe("820 never came");
  expect(leaves(1, 5, 0, 0, 0, 30000)).toBe("3600 never came");
});
