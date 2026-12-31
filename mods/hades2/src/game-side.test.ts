import { join } from "node:path";
import { checkPort, checkVersion } from "@mods/cli/testing";
import { expect, test } from "vitest";
import { judgeDoors } from "../../../packages/hades/src/logic/doors.ts";
import { Build } from "../../../packages/hades/src/logic/rules.ts";
import rewards from "../tests/rewards.json";
import { game } from "./game.ts";

const mod = join(import.meta.dirname, "..");

test("version and port are the same on both sides", () => {
  checkVersion(mod, { file: "game/plugin/main.lua", pattern: /^local VERSION = "([^"]+)"/m });
  checkVersion(mod, { file: "game/plugin/manifest.json", pattern: /"version_number": "([^"]+)"/ });
  checkPort(mod, { file: "game/plugin/main.lua", pattern: /or (\d{5})\n/ });
});

const { art } = game;
/** These always come with a god, whose symbol and name the page shows. */
const OF_A_GOD = ["Boon", "Devotion"];
const COUNTDOWN = [0, 1, 2, 3, 4, 5, 6].map((n) => `ClockworkCountdown${n}`);
const plain = [...rewards.stores, ...rewards.forced, ...COUNTDOWN].filter((id) => !OF_A_GOD.includes(id));

test("no door is bare: every reward this game puts on one has a picture, and the page keeps it", () => {
  expect(plain.filter((id) => !art.rewards[id])).toEqual([]);
  const files = Object.values(art.rewards).filter((file) => file !== undefined);
  expect(files.filter((file) => !art.keep.some(([wanted]) => wanted.test(file)))).toEqual([]);
});

test("no door only says Reward: what the game has no plain name for gets one from the page", () => {
  const build = new Build({ traits: {}, req: {}, gods: {} }, { active: true, traits: [], gods: [], pins: [], eligible: {} });
  const exits = plain.map((id) => ({ id, reward: id, hidden: false, elite: false, also: [] }));
  const nameless = judgeDoors(game, build, undefined, { exits }).filter((door) => door.title === "Reward");
  // For these the plugin sends the game's own name.
  expect(nameless.map((door) => door.id)).toEqual(["GiftDrop", ...rewards.forced]);
  // Still without a line about them: the name says it.
  const silent = judgeDoors(game, build, undefined, { exits }).filter((door) => door.title !== "Reward" && !door.text);
  expect(silent.map((door) => door.id).filter((id) => id !== "MaxHealthDrop")).toEqual([]);
});

test("a gate to Chaos has its own picture before the god is met, and his symbol after", () => {
  const met = { id: "1", kind: "chaos", reward: "TrialUpgrade", god: "Chaos", hidden: false, elite: false, also: [] };
  const build = new Build({ traits: {}, req: {}, gods: { Chaos: { met: true } } }, { active: true, traits: [], gods: [], pins: [], eligible: {} });
  const [known, unknown] = judgeDoors(game, build, undefined, { exits: [met, { ...met, id: "2", god: undefined }] });
  expect(known).toMatchObject({ title: "Chaos", god: "Chaos" });
  expect(unknown).toMatchObject({ title: "Chaos", god: undefined });
  expect(known!.text).toBeTruthy();
});
