import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { checkBuilt, checkPort, checkVersion } from "@mods/cli/testing";
import { expect, test } from "vitest";
import { judgeDoors } from "../../../packages/hades/src/logic/doors.ts";
import { Build } from "../../../packages/hades/src/logic/rules.ts";
import { game } from "./game.ts";

const mod = join(import.meta.dirname, "..");

test("the shipped launcher was built from this source: run game-src/build.sh after changing it", () =>
  checkBuilt(mod, { folders: ["game-src"], only: /\.[ch]$/ }));

test("version and port are the same on both sides", () => {
  checkVersion(mod, { file: "game/HadesDS/Exporter.lua", pattern: /^local VERSION = "([^"]+)"/m });
  checkVersion(mod, { file: "game-src/launcher.c", pattern: /"HadesDS (\d+\.\d+\.\d+);/ });
  checkPort(mod, { file: "game-src/launcher.c", pattern: /\b(27\d{3})\b/ });
});

const { art, bosses, combos } = game;
const kept = (sprite: string) => art.keep.some(([pattern]) => pattern.test(sprite));
interface Line {
  t: string;
  exits?: { reward?: string; god?: string; kind?: string }[];
}
const fixtures = new URL("../fixtures/", import.meta.url);
const lines = readdirSync(fixtures)
  .filter((file) => file.endsWith(".jsonl"))
  .flatMap((file) =>
    readFileSync(new URL(file, fixtures), "utf8")
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line) as Line),
  );

test("every picture the page asks for is kept when the game's package is read", () => {
  const wanted = [
    art.life,
    art.coin,
    art.slab(undefined),
    art.backdrop("idle", undefined)!,
    ...["Tartarus", "Asphodel", "Elysium", "Styx"].map((region) => art.backdrop("run", region)!),
    ...["Common", "Rare", "Epic", "Heroic", "Legendary", "Duo"].map((rarity) => art.frame(rarity)),
    ...Object.values(art.slot),
    ...Object.values(art.rewards),
    ...["Zeus", "Poseidon", "Athena", "Aphrodite", "Ares", "Artemis", "Dionysus", "Hermes", "Demeter", "Chaos"].map((god) => art.symbol(god)),
  ];
  expect(wanted.filter((sprite) => !kept(sprite))).toEqual([]);
});

test("everyone with a known face has a portrait that is kept, under the name the game uses", () => {
  const file = (who: string) => ({ Harpy: "Megaera", Harpy2: "Alecto", Harpy3: "Tisiphone" })[who] ?? who;
  for (const who of Object.keys(art.faces)) {
    const sprite = `Portraits\\Portraits_${file(who)}_01`;
    expect(kept(sprite) && art.portrait(who).sprites.some((pattern) => pattern.test(sprite)), who).toBe(true);
  }
});

test("each reward in the fixtures without a god has a picture", () => {
  const plain = lines.flatMap((line) => line.exits ?? []).filter((exit) => exit.reward && !exit.god);
  expect(plain.length).toBeGreaterThan(5);
  expect(plain.filter((exit) => !art.rewards[exit.reward!])).toEqual([]);
});

test("no door is bare: every reward this game puts on one has a picture and a line about it", () => {
  // RewardStoreData in the game's LootData.lua, without the boons of a god, plus what the exporter sends for a gate.
  const kinds = ["RoomRewardMetaPointDrop", "GemDrop", "LockKeyDrop", "GiftDrop"];
  const rewards = [
    ...kinds,
    ...kinds.map((kind) => `${kind}RunProgress`),
    ...["SuperGemDrop", "SuperLockKeyDrop", "SuperGiftDrop", "RoomRewardMaxHealthDrop", "RoomRewardMoneyDrop"],
    ...["StackUpgrade", "WeaponUpgrade", "Shop", "TrialUpgrade"],
  ];
  const build = new Build({ traits: {}, req: {}, gods: {} }, { active: true, traits: [], gods: [], pins: [], eligible: {} });
  const exits = rewards.map((reward) => ({ id: reward, reward, name: reward, hidden: false, elite: false, also: [] }));
  const bare = judgeDoors(build, undefined, { exits }).filter((door) => !door.text || !art.rewards[door.id]);
  expect(bare).toEqual([]);
});

test("boss tips fit their health marks: one stretch more than there are marks, highest first", () => {
  for (const boss of bosses) {
    expect(boss.marks, boss.id).toEqual([...boss.marks].sort((a, b) => b - a));
    if (boss.phases.length) expect(boss.phases, boss.id).toHaveLength(boss.marks.length + 1);
  }
});

test("a recommended build never lists a boon twice, nor its own goal as a step", () => {
  for (const combo of combos) {
    const boons = [combo.goal, ...combo.get, ...combo.also];
    expect(new Set(boons).size, `${combo.weaponId} ${combo.aspect} ${combo.goal}`).toBe(boons.length);
  }
});
