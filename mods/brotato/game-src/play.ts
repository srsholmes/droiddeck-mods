/**
 * Runs the real scripts of game/ in the pretend game and collects what they send.
 *   bun game-src/play.ts <situation>     prints it as a fixture
 *   bun game-src/play.ts all             writes every fixture that comes from here
 * Needs Godot 3 (3.6 or newer): GODOT3=<path>, or `godot3` on the PATH.
 */
import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { startHelper, until } from "@mods/cli/testing";
import { protocol } from "../src/protocol.ts";

export const GODOT = process.env.GODOT3 || "godot3";
export const hasGodot = () => spawnSync(GODOT, ["--version"], { timeout: 20_000 }).status === 0;

const mod = join(import.meta.dirname, "..");
export const TOPICS = ["hello", "status", "run", "offers", "stats", "build"] as const;

/** Situations whose newest messages are fixtures/<name>.jsonl. */
export const FIXTURES = [
  "between-runs",
  "wave",
  "dlc-stats",
  "shop",
  "shop-special",
  "shop-sentences",
  "shop-pays-hp",
  "shop-empty",
  "shop-rules",
  "wave-over",
  "level-up",
  "level-up-two-players",
  "crate",
  "crate-weapon",
  "long-build",
  "part-stops",
  "unknown-game-version",
] as const;

export async function play(situation: string, options: { env?: Record<string, string>; refuse?: boolean } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "brotato-pretend-"));
  cpSync(join(mod, "game-src/pretend-game"), dir, { recursive: true });
  cpSync(join(mod, "game"), dir, { recursive: true });
  if (situation === "part-stops") {
    const reader = join(dir, "droiddeck-companion/read.gd");
    const broken = readFileSync(reader, "utf8").replace("func offers() -> Dictionary:", "func offers():\n\treturn null\n\n\nfunc _never() -> Dictionary:");
    writeFileSync(reader, broken);
  }
  const helper = await startHelper({
    program: "/usr/bin/env",
    args: (port) => [`DROIDDECK_COMPANION_PORT=${port}`, GODOT, "--no-window", "--audio-driver", "Dummy", "--path", dir],
    env: { HOME: dir, PATH: process.env.PATH ?? "", PRETEND: situation, ...options.env },
    protocol,
    refuse: options.refuse ?? false,
  });
  const stop = () => {
    helper.stop();
    rmSync(dir, { recursive: true, force: true });
  };
  return { ...helper, dir, stop };
}

/** The newest line of each topic, once it has been quiet for a moment, with a session and numbers that never differ. */
export async function record(situation: string): Promise<string> {
  const game = await play(situation);
  try {
    const wanted =
      situation === "unknown-game-version" ? ["hello", "status"] : situation === "part-stops" ? ["hello", "status", "run", "stats", "build"] : TOPICS;
    let seen = 0;
    let since = Date.now();
    await until(() => {
      const real = game.lines.filter((l) => !l.includes('"t":"beat"')).length;
      if (real !== seen) [seen, since] = [real, Date.now()];
      for (const topic of wanted) if (game.newest(topic) === undefined) throw new Error(`${situation}: no ${topic}\n${game.log()}`);
      // longer than the slowest pace in companion.gd: the texts of a build come over several turns
      if (Date.now() - since < 2500) throw new Error(`${situation}: never quiet`);
    }, 20_000);
    const newest = wanted.map((topic) => game.lines.filter((l) => l.startsWith(`{"t":"${topic}"`)).at(-1)!);
    return newest.map((line, i) => `${line.replace(/"session":"[^"]*","seq":\d+/, `"session":"${situation}","seq":${i + 1}`)}\n`).join("");
  } finally {
    game.stop();
  }
}

if (import.meta.main) {
  const name = process.argv[2];
  if (name === "all") {
    await Promise.all(FIXTURES.map(async (f) => writeFileSync(join(mod, `fixtures/${f}.jsonl`), await record(f))));
    // the same shop with another tab open, or a card tapped
    for (const [file, from, tap] of [
      ["build", "shop", "Build"],
      ["setup", "wave", "Setup"],
      ["long-build-open", "long-build", "Build"],
      ["offer-open", "shop", "Whisk III"],
      ["stat-open", "wave", "Crust"],
      ["item-open", "build", "Clothes Peg"],
    ] as const)
      writeFileSync(join(mod, `fixtures/${file}.jsonl`), `${readFileSync(join(mod, `fixtures/${from}.jsonl`), "utf8")}{"tap":"${tap}"}\n`);
  } else if (name) process.stdout.write(await record(name));
  process.exit(0);
}
