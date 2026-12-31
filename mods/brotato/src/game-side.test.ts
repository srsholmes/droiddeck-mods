import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseLine } from "@mods/kit";
import { checkPort, checkVersion, until } from "@mods/cli/testing";
import { beforeAll, describe, expect, onTestFinished, test } from "vitest";
import { FIXTURES, GODOT, hasGodot, play, record, TOPICS } from "../game-src/play.ts";
import { protocol } from "./protocol.ts";

const mod = join(import.meta.dirname, "..");
const fixture = (name: string) => readFileSync(join(mod, `fixtures/${name}.jsonl`), "utf8");
// Skipped without Godot, in CI too: its runner has no Godot 3 and the workflow does not install one, so failing there
// would only block every pull request. Run these on a computer that has it after every change in game/.
const missing = !hasGodot();
if (missing) console.warn(`${GODOT} (Godot 3.6 or newer) is not there: the game-side scripts are NOT tested in this run`);

test("version and port are those of the package", () => {
  checkVersion(mod, { file: "game/droiddeck-companion/companion.gd", pattern: /const VERSION = "([^"]+)"/ });
  checkPort(mod, { file: "game/droiddeck-companion/companion.gd", pattern: /const PORT = (\d+)/ });
});

test("the game loads the script that the package installs", () => {
  const path = /DroidDeckCompanion="\*?res:\/\/([^"]+)"/.exec(readFileSync(join(mod, "game/override.cfg"), "utf8"))![1]!;
  expect(existsSync(join(mod, "game", path))).toBe(true);
});

test.each([
  ["build", "shop"],
  ["setup", "wave"],
  ["offer-open", "shop"],
  ["stat-open", "wave"],
  ["item-open", "build"],
  ["long-build-open", "long-build"],
])("%s is what the game sends for %s, and one tap more", (name, from) => {
  expect(fixture(name).startsWith(fixture(from))).toBe(true);
  expect(fixture(name).slice(fixture(from).length)).toMatch(/^\{"tap":"[^"]+"\}\n$/);
});

describe.skipIf(missing)("the scripts in a pretend game", () => {
  const sent = new Map<string, string>();
  // Several at once: each one mostly waits.
  beforeAll(async () => {
    const left = [...FIXTURES];
    const worker = async () => {
      for (let name = left.shift(); name; name = left.shift()) sent.set(name, await record(name).catch((e) => String(e)));
    };
    await Promise.all(Array.from({ length: 5 }, worker));
  }, 120_000);

  test.each(FIXTURES)("%s: what they send is what the page expects, and is the fixture", (name) => {
    const text = sent.get(name)!;
    for (const line of text.trim().split("\n")) expect(parseLine(protocol, line)).toMatchObject({ ok: true });
    expect(text).toBe(fixture(name));
  });

  test("a stat off the main list comes as the game's sentence, or as a number with a name", () => {
    const offers = sent
      .get("shop-sentences")!
      .split("\n")
      .find((l) => l.includes('"t":"offers"'))!;
    const cards = JSON.parse(offers).list.map((o: { changes: { key: string; name: string }[]; text?: string }) => [o.changes.map((c) => c.key), !!o.text]);
    expect(cards).toEqual([
      [["stat_ranged_damage"], true],
      [[], true],
      [["stat_armor", "stat_speed"], false],
      [["xp_gain", "structure_attack_speed"], false],
    ]);
  });

  test("the token comes first, then hello, and again after the connection was cut", { timeout: 40_000 }, async () => {
    const game = await play("shop");
    onTestFinished(game.stop);
    const heard = () => TOPICS.forEach((topic) => expect(game.newest(topic)).toBeDefined());
    await until(heard, 20_000);
    expect(game.lines[0]).toBe("secret");
    expect(JSON.parse(game.lines[1]!)).toMatchObject({ t: "hello", seq: 1 });
    game.lines.length = 0;
    game.hangUp();
    await until(heard, 20_000);
    expect(game.lines[0]).toBe("secret");
    expect(JSON.parse(game.lines[1]!).t).toBe("hello");
    await until(() => expect(game.lines.some((l) => l.includes('"t":"beat"'))).toBe(true), 10_000);
  });

  test("things that are gone, empty or not numbers leave gaps, not errors", { timeout: 40_000 }, async () => {
    const game = await play("odd");
    onTestFinished(game.stop);
    await until(() => TOPICS.forEach((topic) => expect(game.newest(topic)).toBeDefined()), 20_000);
    await new Promise((r) => setTimeout(r, 1500));
    expect(game.newest("status").off).toBeUndefined();
    expect(game.newest("offers").list.length).toBeGreaterThan(2);
    expect(game.log()).not.toContain("SCRIPT ERROR");
    expect(game.newest("stats").primary.find((s: { key: string }) => s.key === "stat_luck")).not.toHaveProperty("value");
  });

  test("hung up on at once, they wait and do not hammer", { timeout: 40_000 }, async () => {
    const game = await play("shop", { refuse: true });
    onTestFinished(game.stop);
    await until(() => expect(game.connections()).toBeGreaterThan(1), 20_000);
    const before = game.connections();
    await new Promise((r) => setTimeout(r, 3000));
    expect(game.connections() - before).toBeLessThan(3);
  });
});
