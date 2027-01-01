// The real reading code (game-src/*.c, built for this machine) against a made-up game and a stand-in for DroidDeck.
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, expect, test } from "vitest";
import { buildNative, checkBuilt, checkPort, checkVersion, replaceFile, startHelper, until } from "@mods/cli/testing";
import { archive } from "../game-src/test/archive.ts";
import { GAME, Memory, type Person } from "../game-src/test/memory.ts";
import { readPack } from "./art/pack.ts";
import { protocol } from "./protocol.ts";

/** What goes into the exe: not the tests, not the stand-in platform. */
const SHIPPED = /^(?!.*\/test\/).*\.[ch]$/;
const source = join(import.meta.dirname, "../game-src");
const shared = mkdtempSync(join(tmpdir(), "ctds-"));
let helperPath: string;

beforeAll(() => {
  helperPath = buildNative(
    ["game.c", "arc.c"].map((f) => join(source, f)),
    ["-DSETTLE_MS=100u", "-DUNKNOWN_MS=700u"],
  );
}, 60_000);
afterAll(() => rmSync(shared, { recursive: true, force: true }));

/** A helper of its own for every test, so they run side by side. */
async function start(onTestFinished: (fn: () => void) => void, { slowMs = 0, refuse = false, token = "secret" } = {}) {
  const work = mkdtempSync(join(shared, "game-"));
  const memory = join(work, "memory");
  const helper = await startHelper({
    program: helperPath,
    args: (port) => [memory, work, work, String(port)],
    env: { DROIDDECK_COMPANION_TOKEN: token, MODULES: "Chrono Trigger.exe=400000,libcocos2d.dll=10000000", ...(slowMs && { SLOW_MS: String(slowMs) }) },
    protocol,
    refuse,
  });
  onTestFinished(helper.stop);
  return {
    ...helper,
    work,
    /** The game runs with this in memory; calling again changes it, quit() ends it. */
    run: (m: Memory) => replaceFile(memory, m.file()),
    quit: () => rmSync(memory),
  };
}

const mod = join(import.meta.dirname, "..");
test("the shipped helper was built from this source", () => checkBuilt(mod, { folders: ["game-src"], shared: ["game-link/native"], only: SHIPPED }));
test("version and port are the same on both sides", () => {
  checkVersion(mod, { file: "game-src/game.c", pattern: /#define EXPORTER "([^"]+)"/ });
  checkPort(mod, { file: "game-src/game.c", pattern: /\.port = (\d+)/ });
});

const PARTY: Person[] = [
  { id: 0, name: "Crono", level: 24, hp: 412, maxHp: 466, mp: 38, maxMp: 45, techs: 6, tp: 230 },
  { id: 2, name: "Lucca", level: 23, hp: 118, maxHp: 389, mp: 41, maxMp: 52, techs: 5 },
];
/** A game with a save loaded, standing in a room. */
function loaded() {
  const m = new Memory();
  m.people(PARTY);
  m.story(0x9f, { 0: 0x81, 510: 0xff });
  m.room(300);
  m.screen("field");
  return m;
}
const beast = { id: 126, hp: 4800, maxHp: 5000, elements: [4, 4, 0, 2], shown: true };

test.concurrent("token first, then hello; beats when nothing happens; the token is never logged", { timeout: 15_000 }, async ({ onTestFinished }) => {
  const { newest, lines, log } = await start(onTestFinished);
  await until(() => expect(newest("scene")).toEqual({ at: "starting" }));
  expect(lines[0]).toBe("secret");
  expect(lines[1]).toContain('"t":"hello"');
  await until(() => expect(lines.at(-1)).toContain('"t":"beat"'));
  expect(log()).not.toContain("secret");
});

test.concurrent("does not read a version it does not know, also when only its size differs", { timeout: 15_000 }, async ({ onTestFinished }) => {
  const { newest, run } = await start(onTestFinished);
  const m = new Memory({ ...GAME, size: GAME.size + 0x1000 });
  m.people(PARTY);
  m.screen("field");
  run(m);
  await until(() => expect(newest("scene")).toEqual({ at: "unsupported" }));
  expect(newest("steps")).toMatchObject({ attached: "ok", build: "failed", save: "waiting" });
  for (const topic of ["party", "place", "save", "battle"]) expect(newest(topic)).toBeUndefined();
});

test.concurrent("logo, title, field, menu over it, world map, a cutscene, title again", { timeout: 25_000 }, async ({ onTestFinished }) => {
  const { newest, run, lines } = await start(onTestFinished);
  const m = loaded();
  m.screen("logo");
  run(m);
  await until(() => expect(newest("scene")).toEqual({ at: "title" }));
  expect(newest("party")).toBeUndefined();
  m.screen("title");
  run(m);
  await until(() => expect(newest("steps")).toMatchObject({ screen: "ok" }));
  m.screen("unknown");
  run(m);
  await new Promise((r) => setTimeout(r, 1500)); // nothing is shown before a field
  expect(newest("scene")).toEqual({ at: "title" });
  m.screen("field");
  run(m);
  await until(() => expect(newest("place")).toEqual({ room: 300 }));
  expect(newest("scene")).toEqual({ at: "field" });
  expect(newest("party").members).toEqual(PARTY.map((p) => ({ ...p, front: true })));
  const { story, flags } = newest("save");
  expect([story, flags.slice(0, 4), flags.slice(-2)]).toEqual([0x9f, "8100", "ff"]);
  expect(newest("steps")).toMatchObject({ attached: "ok", build: "ok", save: "ok", screen: "ok", battle: "waiting" });
  m.screen("field", "menu");
  run(m);
  await until(() => expect(newest("scene").at).toBe("menu"));
  m.screen("world");
  run(m);
  await until(() => expect(newest("scene").at).toBe("world"));
  await until(() => expect(newest("place")).toEqual({})); // the old room number is not told
  m.screen("unknown");
  run(m);
  await until(() => expect(newest("scene").at).toBe("other"));
  expect(newest("party").members).toHaveLength(2);
  m.screen("title");
  run(m);
  await until(() => expect(newest("scene").at).toBe("title"));
  // the save stays in memory after quitting, and is not shown as if it were played
  const sent = lines.length;
  await new Promise((r) => setTimeout(r, 1500));
  expect(newest("scene")).toEqual({ at: "title" });
  expect(lines.slice(sent).filter((l) => /"t":"(party|save|place)"/.test(l))).toEqual([]);
});

test.concurrent("a fight from start to end", { timeout: 25_000 }, async ({ onTestFinished }) => {
  const { newest, run, log } = await start(onTestFinished);
  const m = loaded();
  m.battle([beast, { id: 5, hp: 0, maxHp: 30, elements: [4, 4, 4, 4] }]);
  run(m);
  await until(() => expect(newest("battle")?.active).toBe(true));
  expect(newest("scene").at).toBe("battle");
  expect(newest("battle").foes).toEqual([{ slot: 0, ...beast }]);
  expect(newest("battle").friends).toEqual(PARTY.map(({ id, hp, maxHp, mp, maxMp }) => ({ id, hp, maxHp, mp, maxMp })));
  m.battle([{ ...beast, hp: 100, elements: [132, 4, 0, 2], shown: false }]);
  run(m);
  await until(() => expect(newest("battle").foes).toMatchObject([{ hp: 100, elements: [132, 4, 0, 2], shown: false }]));
  m.battle(null);
  run(m);
  await until(() => expect(newest("battle")).toEqual({ active: false, foes: [], friends: [] }));
  expect(newest("scene").at).toBe("field");
  expect(log().match(/enemy 126/g)).toHaveLength(1);
});

test.concurrent("a fight is taken back at the title and when it can't be read any more", { timeout: 25_000 }, async ({ onTestFinished }) => {
  const { newest, run } = await start(onTestFinished);
  const over = { active: false, foes: [], friends: [] };
  const m = loaded();
  m.battle([beast]);
  run(m);
  await until(() => expect(newest("battle")?.active).toBe(true));
  m.screen("title");
  run(m);
  await until(() => expect(newest("scene").at).toBe("title"));
  await until(() => expect(newest("battle")).toEqual(over));
  const again = loaded();
  again.battle([beast]);
  run(again);
  await until(() => expect(newest("battle").active).toBe(true));
  again.forget("fighters");
  run(again);
  await until(() => expect(newest("steps")).toMatchObject({ battle: "failed", note: "the battle could not be read" }));
  await until(() => expect(newest("battle")).toEqual(over));
});

test.concurrent(
  "impossible numbers are left out, long names are followed, a name that is no text is left out",
  { timeout: 15_000 },
  async ({ onTestFinished }) => {
    const { newest, run } = await start(onTestFinished);
    const m = loaded();
    m.people([
      { ...PARTY[0]!, name: 'Cr\u00f4no"\\ of Truce Village' },
      { ...PARTY[1]!, hp: 5000 },
      { ...PARTY[1]!, id: 5, name: "\u0001x" },
    ]);
    run(m);
    await until(() => expect(newest("party")).toBeDefined());
    const { name: _, ...ayla } = { ...PARTY[1]!, id: 5, front: true };
    expect(newest("party").members).toEqual([{ ...PARTY[0], name: 'Cr\u00f4no"\\ of Truce Village', front: true }, ayla]);
  },
);

test.concurrent("without the screen a save that looks right is still shown", { timeout: 20_000 }, async ({ onTestFinished }) => {
  const { newest, run } = await start(onTestFinished);
  const m = loaded();
  m.forget("director");
  run(m);
  await until(() => expect(newest("party")?.members).toHaveLength(2), 15_000);
  await until(() => expect(newest("steps")).toMatchObject({ save: "ok", screen: "failed", note: "the screen the game shows could not be read" }));
  expect(newest("scene")).toEqual({ at: "other" });
});

test.concurrent("unreadable memory stops the reading and says so", { timeout: 15_000 }, async ({ onTestFinished }) => {
  const { newest, run } = await start(onTestFinished);
  const m = loaded();
  m.forget("canvas");
  run(m);
  await until(() => expect(newest("scene")).toEqual({ at: "stopped" }));
  await until(() => expect(newest("steps").note).toMatch(/could not be read/));
});

test.concurrent("after a lost link everything current is sent again", { timeout: 15_000 }, async ({ onTestFinished }) => {
  const { newest, run, lines, hangUp } = await start(onTestFinished);
  run(loaded());
  await until(() => expect(newest("save")).toBeDefined());
  lines.length = 0;
  hangUp();
  await until(() => expect(newest("save")).toBeDefined());
  expect(lines[0]).toBe("secret");
  expect(lines.slice(1, 8).map((l) => JSON.parse(l).t)).toEqual(["hello", "steps", "scene", "art", "party", "place", "save"]);
});

test.concurrent("a new game start is a new session", { timeout: 15_000 }, async ({ onTestFinished }) => {
  const { newest, run, lines, quit } = await start(onTestFinished);
  run(loaded());
  await until(() => expect(newest("scene").at).toBe("field"));
  const first = JSON.parse(lines.at(-1)!).session;
  quit();
  await until(() => expect(newest("scene")).toEqual({ at: "starting" }));
  expect(JSON.parse(lines.at(-1)!).session).not.toBe(first);
});

test.concurrent("stays inside the read budget in a battle", { timeout: 25_000 }, async ({ onTestFinished }) => {
  const { newest, run } = await start(onTestFinished);
  const m = loaded();
  m.battle([beast]);
  run(m);
  await until(() => expect(newest("steps")?.calls).toBeGreaterThan(0), 14_000);
  expect(newest("steps").calls).toBeLessThanOrEqual(100);
  expect(newest("steps").kb).toBeLessThanOrEqual(100);
});

test.concurrent("reads that take too long stop the reading", { timeout: 25_000 }, async ({ onTestFinished }) => {
  const { newest, run } = await start(onTestFinished, { slowMs: 10 });
  const m = loaded();
  m.battle([beast]);
  run(m);
  await until(() => expect(newest("scene")).toEqual({ at: "stopped" }), 18_000);
  await until(() => expect(newest("steps").note).toMatch(/too slow/));
});

test.concurrent("fills the package's cache files from the game's archive, and never creates one", { timeout: 15_000 }, async ({ onTestFinished }) => {
  const { newest, run, work } = await start(onTestFinished);
  const night = Buffer.from(Array.from({ length: 200_000 }, (_, i) => (i * i) >> 7));
  const words = Buffer.from("Nu\n".repeat(9000));
  mkdirSync(join(work, "cache"));
  writeFileSync(join(work, "resources.bin"), archive({ "illust/gr_009.png": night, "Localize/en/msg/monster.txt": words }));
  for (const f of ["core", "paintings"]) writeFileSync(join(work, "cache", `${f}.bin`), "");
  run(loaded());
  await until(() => expect(newest("art")).toEqual({ state: "failed", ready: ["core", "paintings"] })); // no figures or monsters in here
  const read = (f: string) => readPack(new Uint8Array(readFileSync(join(work, "cache", `${f}.bin`))).buffer);
  expect([...read("paintings").keys()]).toEqual(["night"]);
  expect(Buffer.from(await read("paintings").get("night")!()).equals(night)).toBe(true);
  expect(Buffer.from(await read("core").get("monster")!()).equals(words)).toBe(true);
  expect(() => statSync(join(work, "cache/monsters0.bin"))).toThrow();
});

test.concurrent("without a token the log says why DroidDeck will not listen", { timeout: 15_000 }, async ({ onTestFinished }) => {
  const { log } = await start(onTestFinished, { token: "" });
  await until(() => expect(log()).toMatch(/gave no token/));
});
