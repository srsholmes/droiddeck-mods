// The real reading code (game-src/, built for this machine) against a made-up game and a stand-in for DroidDeck.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, expect, test } from "vitest";
import { buildNative, checkBuilt, checkPort, checkVersion, replaceFile, startHelper, until } from "@mods/cli/testing";
import { BASE, Memory } from "../game-src/test/memory.ts";
import { client, engine } from "../game-src/test/program.ts";
import { AMMO_INFO } from "./data/ammo.ts";
import { AMMO, protocol } from "./protocol.ts";

const mod = join(import.meta.dirname, "..");
const shared = mkdtempSync(join(tmpdir(), "bmds-"));
let program: string;
beforeAll(
  () =>
    void (program = buildNative(
      ["game.c", "layout.c", "insecure.c", "test/insecure_fake.c"].map((f) => join(mod, "game-src", f)),
      ["-DSETTLE_MS=100u", "-DLOST_MS=2500u"],
    )),
  60_000,
);
afterAll(() => rmSync(shared, { recursive: true, force: true }));

test("the shipped helper was built from this source", () =>
  checkBuilt(mod, { folders: ["game-src"], shared: ["game-link/native"], only: /^(?!.*\/test\/).*\.[ch]$/ }));
test("version and port are the same on both sides", () => {
  checkVersion(mod, { file: "game-src/game.c", pattern: /#define EXPORTER "([^"]+)"/ });
  checkPort(mod, { file: "game-src/game.c", pattern: /\.port = (\d+)/ });
});

interface Files {
  client?: Uint8Array | null;
  engine?: Uint8Array | null;
  env?: Record<string, string>;
  /** The running game's command line as Windows tells it. Null: it can't, as under Wine. */
  command?: string | null;
  /** The same in the game's own memory. */
  ownCopy?: string;
}
/** A helper of its own for every test, so they run side by side. */
async function start(onTestFinished: (fn: () => void) => void, files: Files = {}) {
  const work = mkdtempSync(join(shared, "game-"));
  for (const d of ["own", "bin", "bms/bin"]) mkdirSync(join(work, d), { recursive: true });
  const { client: c = client().file, engine: e = engine().file, env, command = STARTED, ownCopy } = files;
  if (c) writeFileSync(join(work, "bms/bin/client.dll"), c);
  if (e) writeFileSync(join(work, "bin/engine.dll"), e);
  writeFileSync(join(work, "bms/steam.inf"), "PatchVersion=100002\r\nClientVersion=9\r\n");
  if (command !== null) writeFileSync(join(work, "command"), command);
  if (ownCopy !== undefined) writeFileSync(join(work, "own_copy"), ownCopy);
  const memory = join(work, "memory");
  const modules = `engine.dll=${BASE.engine.toString(16)},client.dll=${BASE.client.toString(16)}`;
  const helper = await startHelper({ program, args: (port) => [memory, work, join(work, "own"), String(port)], env: { MODULES: modules, ...env }, protocol });
  onTestFinished(helper.stop);
  const run = (m: Memory) => replaceFile(memory, m.file());
  return { ...helper, run, quit: () => rmSync(memory), see: (m: Memory, check: () => void) => (run(m), until(check)) };
}
const STARTED = '"Z:\\games\\Black Mesa\\bms.exe" -insecure -steam';
const slow = { timeout: 25_000 };
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const NOTHING = Object.fromEntries(AMMO.map((a) => [a, 0]));

test.concurrent("token first, then hello; beats while nothing happens", slow, async ({ onTestFinished }) => {
  const { newest, lines, log } = await start(onTestFinished);
  await until(() => expect(newest("status")).toEqual({ stage: "starting" }));
  expect(lines[0]).toBe("secret");
  expect(lines[1]).toContain('"t":"hello"');
  await until(() => expect(lines.at(-1)).toContain('"t":"beat"'));
  expect(log()).not.toContain("secret");
});

test.concurrent("in a level: health, suit power, the weapon in hand, all ammo, the level", slow, async ({ onTestFinished }) => {
  const { newest, see } = await start(onTestFinished);
  const m = new Memory();
  for (const a of AMMO) m.ammo(AMMO_INFO[a].index, 10 + AMMO_INFO[a].index);
  m.ammo(14, 99); // not the player's
  await see(m, () => expect(newest("status")).toEqual({ stage: "playing" }));
  expect(newest("hello")).toEqual({ exporter: "0.1.0", game: "100002" });
  expect(newest("steps")).toMatchObject({ attached: "ok", level: "ok", player: "ok" });
  expect(newest("place")).toEqual({ map: "bm_c1a2a" });
  expect(newest("vitals")).toEqual({ health: 78, armour: 45, hev: true });
  // each count under the name whose number the page has for it, too
  const stock = Object.fromEntries(AMMO.map((a) => [a, 10 + AMMO_INFO[a].index]));
  expect(newest("ammo")).toEqual({ clip: 30, type: "9mm", altType: "mp5grenade", stock });
  m.health(-12);
  m.suit(false);
  m.armour(0, 77); // the other place of that name is not the one in use
  m.level("BM_C1A2B");
  await see(m, () => expect(newest("vitals")).toEqual({ health: 0, armour: 0, hev: false }));
  await until(() => expect(newest("place")).toEqual({ map: "bm_c1a2b" }));
});

test.concurrent("weapons: no magazine, no ammo, ammo without a name, one just given up, empty hands", slow, async ({ onTestFinished }) => {
  const { newest, see } = await start(onTestFinished);
  const m = new Memory();
  const cases = [
    [{ type: 5 }, { type: "energy" }],
    [
      { clip: 0, type: 4 },
      { clip: 0, type: "buckshot" },
    ],
    [{}, { noAmmo: true }],
    [
      { clip: 3, type: 14 },
      { clip: 3, unnamed: true },
    ],
    [{ clip: 3, type: 1, serial: 6 }, {}],
    [
      { clip: 5, type: 3 },
      { clip: 5, type: "bolt" },
    ],
    [null, {}],
  ] as const;
  for (const [holds, want] of cases) {
    m.holds(holds);
    await see(m, () => expect(newest("ammo")).toEqual({ ...want, stock: NOTHING }));
  }
});

test.concurrent("menu, a level that loads, play, another level, back to the menu", slow, async ({ onTestFinished }) => {
  const { newest, see, run } = await start(onTestFinished);
  const m = new Memory();
  const stage = (s: string) => () => expect(newest("status")).toEqual({ stage: s });
  m.level("background03");
  await see(m, stage("menu"));
  expect(newest("vitals")).toBeUndefined();
  m.level(undefined);
  await see(m, stage("loading"));
  expect(newest("place")).toEqual({});
  m.level("bm_c0a0a");
  m.there(false);
  run(m);
  await wait(700);
  stage("loading")();
  m.there(true);
  await see(m, stage("playing"));
  m.level(undefined);
  await see(m, stage("loading"));
  m.level("workshop/my_map");
  await see(m, stage("playing"));
  await until(() => expect(newest("place")).toEqual({ map: "workshop/my_map" }));
  m.level("dm_bounce");
  await see(m, stage("multiplayer"));
  m.level("background03");
  await see(m, stage("menu"));
});

test.concurrent("a player who is not the first is found by his own number", slow, async ({ onTestFinished }) => {
  const { newest, see } = await start(onTestFinished);
  const m = new Memory();
  m.slot(3);
  await see(m, () => expect(newest("vitals")?.health).toBe(78));
});

test.concurrent("on another server the game is let go until its next start", slow, async ({ onTestFinished }) => {
  const { newest, see, run, quit, log } = await start(onTestFinished);
  const m = new Memory();
  await see(m, () => expect(newest("status")).toEqual({ stage: "playing" }));
  m.server(false);
  m.level("some_map"); // no name that would tell
  await see(m, () => expect(newest("status")).toEqual({ stage: "multiplayer" }));
  expect(newest("place")).toEqual({});
  expect(log()).toContain("let go until its next start");
  m.server(true);
  m.level("bm_c1a2a");
  run(m);
  await wait(1500);
  expect(newest("status")).toEqual({ stage: "multiplayer" });
  quit();
  await until(() => expect(newest("status")).toEqual({ stage: "starting" }));
  await see(m, () => expect(newest("status")).toEqual({ stage: "playing" }));
});

test.concurrent("the numbers are found where an update moved them, and with another kind of handle", slow, async ({ onTestFinished }) => {
  const c = client({ moved: 0x120, bits: 12 });
  const { newest, see } = await start(onTestFinished, { client: c.file });
  await see(new Memory(c), () => expect(newest("vitals")).toEqual({ health: 78, armour: 45, hev: true }));
  expect(newest("ammo")).toMatchObject({ clip: 30, type: "9mm" });
});

test.concurrent("a build that does not name suit power is read without it", slow, async ({ onTestFinished }) => {
  const c = client({ without: ["m_ArmorValue"] });
  const { newest, see } = await start(onTestFinished, { client: c.file });
  await see(new Memory(c), () => expect(newest("vitals")).toEqual({ health: 78, hev: true }));
});

test.concurrent.for([
  ["no name of a field", client({ without: ["m_iClip1"] }).file, "not named"],
  ["two lists that do not agree", client({ torn: ["m_iHealth"] }).file, "do not agree"],
  ["another class of player", client({ player: ".?AVC_OtherPlayer@@" }).file, "class is not named"],
  ["64 bit", client({ machine: 0x8664 }).file, "not the 32-bit one"],
  ["a cut-off file", client().file.subarray(0, 0x3000), "cut off"],
  ["no file", null, "could not be read from disk"],
  ["something else", Buffer.alloc(5000, 7), "not a Windows program"],
] as const)("a client that is not known still leaves the place: %s", slow, async ([, file, why], { onTestFinished }) => {
  const { newest, see } = await start(onTestFinished, { client: file });
  await see(new Memory(), () => expect(newest("status")).toEqual({ stage: "playing" }));
  expect(newest("place")).toEqual({ map: "bm_c1a2a" });
  expect(newest("steps")).toMatchObject({ level: "ok", player: "failed" });
  expect(newest("steps").note).toContain(why);
  expect(newest("vitals")).toBeUndefined();
});

test.concurrent.for([
  ["other answers", engine({ strange: true }).file],
  ["no option to keep off servers with anti-cheat", engine({ insecure: false }).file],
  ["no file", null],
] as const)("an engine that is not known: nothing is read (%s)", slow, async ([, file], { onTestFinished }) => {
  const { newest, see } = await start(onTestFinished, { engine: file });
  await see(new Memory(), () => expect(newest("status")).toEqual({ stage: "unsupported" }));
  expect(newest("steps")).toMatchObject({ attached: "waiting", level: "failed" });
  expect(newest("place")).toEqual({});
});

const FAR = "bms.exe -insecure -steam";
const NOT = '"Z:\\-insecure\\bms.exe" -steam -disabledxvk';
test.concurrent.for([
  ["a game that someone else started", { env: { CHILD: "9" }, command: FAR, ownCopy: FAR }, "not the one this companion started", []],
  ["a game whose starter told nothing", { env: { CHILD: "0" }, command: FAR, ownCopy: FAR }, "not the one this companion started", []],
  ["Windows tells a line without it", { command: NOT, ownCopy: FAR }, "runs without -insecure", []],
  ["only as a part of something else", { command: 'bms.exe -insecurely +name "a -insecure b"' }, "runs without -insecure", []],
  ["it is not the first word", { command: "bms.exe -steam -insecure" }, "runs without -insecure", []],
  ["Windows fails to answer", { env: { ASK_FAILS: "1" }, command: FAR, ownCopy: FAR }, "could not be found out", []],
  [
    "Windows can't tell, and the game's own copy is without it",
    { command: null, ownCopy: NOT },
    "runs without -insecure",
    ["opened", "its own copy", "closed"],
  ],
  ["Windows can't tell, and there is no own copy", { command: null }, "could not be found out", ["opened", "its own copy", "closed"]],
] as const)("not read, since it may join servers with anti-cheat: %s", slow, async ([, files, why, steps], { onTestFinished }) => {
  const { newest, run, log } = await start(onTestFinished, files);
  run(new Memory());
  await until(() => expect(newest("status")).toEqual({ stage: "unsafe" }));
  expect(newest("steps")).toMatchObject({ attached: "failed", level: "waiting", player: "waiting" });
  expect(newest("steps").note).toContain(why);
  await wait(2500); // and it is not tried again
  expect(newest("status")).toEqual({ stage: "unsafe" });
  expect(newest("place")).toEqual({});
  expect(newest("vitals")).toBeUndefined();
  expect([...log().matchAll(/^test: (.*)$/gm)].map((m) => m[1])).toEqual(steps);
  expect(log()).not.toContain("game: loaded at"); // the first thing that is read of it after the proof
});

test.concurrent.for([
  ["Windows tells its command line", { command: FAR }, ["opened"]],
  ["Windows can't, as under Wine, but the game's own copy has it", { command: null, ownCopy: FAR }, ["opened", "its own copy"]],
] as const)("the game started here with -insecure is read: %s", slow, async ([, files, steps], { onTestFinished }) => {
  const { newest, see, log } = await start(onTestFinished, files);
  await see(new Memory(), () => expect(newest("vitals")?.health).toBe(78));
  expect([...log().matchAll(/^test: (.*)$/gm)].map((m) => m[1])).toEqual(steps);
  expect(log().indexOf("test: ")).toBeLessThan(log().indexOf("game: loaded at"));
});

test("-insecure is always put right behind the program, and counts nowhere else", () => {
  const tool = join(shared, "insecure");
  execFileSync("cc", [
    "-Wall",
    "-Wextra",
    "-Werror",
    "-fsanitize=address,undefined",
    "-o",
    tool,
    ...["insecure.c", "test/insecure.c"].map((f) => join(mod, "game-src", f)),
  ]);
  const run = (...args: string[]) => execFileSync(tool, args, { encoding: "utf8" });
  const exe = '"Z:\\Black Mesa\\bms.exe"';
  for (const [given, want] of [
    [`${exe} -steam -disabledxvk`, `${exe} -insecure -steam -disabledxvk`],
    [`${exe} `, `${exe} -insecure `],
    [exe, `${exe} -insecure`],
    ["bms.exe -steam", "bms.exe -insecure -steam"],
    [`${exe} -steam -insecure +map x`, `${exe} -insecure -steam -insecure +map x`],
    [`${exe} -insecure`, `${exe} -insecure -insecure`],
    [`${exe} +name "my -insecure name"`, `${exe} -insecure +name "my -insecure name"`],
    [`${exe} +say "a \\" -insecure b"`, `${exe} -insecure +say "a \\" -insecure b"`],
    // the engine splits these in another way, or cuts them off, and would run without the player's own one
    [`${exe} +name a"b "x -insecure "y"`, `${exe} -insecure +name a"b "x -insecure "y"`],
    [`${exe} ${"x".repeat(4100)} -insecure`, `${exe} -insecure ${"x".repeat(4100)} -insecure`],
    [`${exe} -insecure2`, `${exe} -insecure -insecure2`],
    ['"Z:\\a -insecure b\\bms.exe" -steam', '"Z:\\a -insecure b\\bms.exe" -insecure -steam'],
  ] as const) {
    expect(run("add", given)).toBe(want);
    expect(run("on", want)).toBe("1");
    expect(run("on", given)).toBe(given === `${exe} -insecure` ? "1" : "0");
  }
  expect(run("on", `"${"x".repeat(4100)}" -insecure`)).toBe("0"); // behind what the engine reads
  expect(run("room", "18", "bms.exe")).toBe("1");
  expect(run("room", "17", "bms.exe")).toBe("0");
});

test("the shipped helper has no way to start or open a program but the one that checks", () => {
  const build = readFileSync(join(mod, "game-src/build.sh"), "utf8");
  expect(build).toContain('-include "$PWD/insecure_win.h"');
  const front = readFileSync(join(mod, "game-src/insecure_win.h"), "utf8");
  expect(front).toContain("#define CreateProcessW start_insecure");
  expect(front).toContain("#define OpenProcess open_insecure");
  const native = join(mod, "../../game-link/native");
  for (const f of ["plat_win.c", "link.c", "topics.c", "reads.c", "steps.c", "stay.c"])
    expect(readFileSync(join(native, f), "utf8")).not.toMatch(/CreateProcessA|ShellExecute|WinExec|NtOpenProcess|\(CreateProcessW\)|\(OpenProcess\)/);
});

test.concurrent("a running game that is not the one on disk is not read", { timeout: 90_000 }, async ({ onTestFinished }) => {
  const { newest, run } = await start(onTestFinished);
  const other = client();
  other.file.writeUInt32LE(0x11111111, 0x88);
  run(new Memory(other));
  await wait(3000);
  expect(newest("status")).toEqual({ stage: "starting" });
  expect(newest("vitals")).toBeUndefined();
});

test.concurrent("a player who is nowhere: the place is told, and he is taken up again when he comes", slow, async ({ onTestFinished }) => {
  const { newest, see } = await start(onTestFinished);
  const m = new Memory();
  m.player.writeUInt32LE(0x12345678, 0); // something else stands there
  await see(m, () => expect(newest("steps")?.player).toBe("failed"));
  await until(() => expect(newest("status")).toEqual({ stage: "playing" }));
  expect(newest("vitals")).toBeUndefined();
  const good = new Memory();
  await see(good, () => expect(newest("steps").player).toBe("ok"));
  await until(() => expect(newest("vitals").health).toBe(78));
});

test.concurrent("numbers that make no sense are not told", slow, async ({ onTestFinished }) => {
  const { newest, see, run, log } = await start(onTestFinished);
  const m = new Memory();
  await see(m, () => expect(newest("vitals")?.health).toBe(78));
  m.ammo(1, -5);
  m.health(50);
  run(m);
  await until(() => expect(log()).toContain("refused: an ammo count -5"));
  expect(newest("vitals").health).toBe(78);
  m.ammo(1, 5);
  await see(m, () => expect(newest("vitals").health).toBe(50));
  expect(log().match(/refused:/g)).toHaveLength(1);
});

test.concurrent("reading that takes too long ends by itself", { timeout: 40_000 }, async ({ onTestFinished }) => {
  const { newest, run } = await start(onTestFinished, { env: { SLOW_MS: "60" } });
  run(new Memory());
  await until(() => expect(newest("status")).toEqual({ stage: "stopped" }), 35_000);
  expect(newest("steps").note).toContain("too slow");
});

test.concurrent("closing the game starts anew; a new link hears everything again", slow, async ({ onTestFinished }) => {
  const { newest, see, quit, lines, hangUp, connections } = await start(onTestFinished);
  await see(new Memory(), () => expect(newest("status")).toEqual({ stage: "playing" }));
  const at = lines.length;
  hangUp();
  await until(() => expect(connections()).toBe(2));
  await until(() => expect(lines.slice(at).filter((l) => /"t":"(hello|vitals|ammo|place|status)"/.test(l)).length).toBeGreaterThanOrEqual(5));
  expect(lines[at]).toBe("secret");
  quit();
  await until(() => expect(newest("status")).toEqual({ stage: "starting" }));
  const again = lines.length;
  hangUp();
  await until(() => expect(connections()).toBe(3));
  await until(() => expect(lines.slice(again).join()).toContain('"t":"status"'));
  expect(lines.slice(again).filter((l) => /"t":"(vitals|ammo)"/.test(l))).toEqual([]);
});
