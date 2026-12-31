/** What the tests of the reader share: the real reading code, built for this machine, and a made-up level. */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, expect, vi } from "vitest";
import { buildNative, replaceFile, startHelper, until } from "@mods/cli/testing";
import { protocol } from "../../src/protocol.ts";
import { memory, type World } from "./memory.ts";

const shared = mkdtempSync(join(tmpdir(), "bio2ds-"));
let program: string;

/** Once in each file of tests. */
export function build() {
  vi.setConfig({ maxConcurrency: 16 }); // each reader waits nearly all the time
  beforeAll(() => {
    program = buildNative(
      ["game.c", "ue.c"].map((f) => join(import.meta.dirname, "..", f)),
      ["-DSETTLE_MS=100u", "-DGONE_MS=1500u", "-DTICK_MS=80u", "-DRETRY_MS=1000u", "-DPATIENCE_MS=1500u"],
    );
  }, 60_000);
  afterAll(() => rmSync(shared, { recursive: true, force: true }));
}

/** A helper of its own for every test, so they run side by side. */
export async function start(onTestFinished: (fn: () => void) => void, { token = "secret" } = {}) {
  const work = mkdtempSync(join(shared, "game-"));
  const file = join(work, "memory");
  const helper = await startHelper({ program, args: (port) => [file, work, work, String(port)], env: { DROIDDECK_COMPANION_TOKEN: token }, protocol });
  onTestFinished(helper.stop);
  return {
    ...helper,
    /** The game runs with this in memory; calling again changes it, quit() ends it. */
    run: (w: World) => replaceFile(file, memory(w)),
    quit: () => rmSync(file),
    stage: (s: string) => until(() => expect(helper.newest("status")).toEqual({ stage: s }), 12_000),
  };
}
/** The session of the last line, and the topics it has had. */
export const last = (lines: string[]) => {
  const all = lines.slice(1).map((l) => JSON.parse(l) as { t: string; session: string });
  const { session } = all.at(-1)!;
  return { session, topics: all.filter((m) => m.session === session).map((m) => m.t) };
};

export const WORLD: World = {
  health: 70.2,
  eve: 45,
  dollars: 86,
  adam: 40,
  level: "Old-Harbour2",
  title: "The Old Harbour",
  room: "BoatHall2",
  rooms: [{ id: "Pier", visited: 12.5 }, { id: "BoatHall2", floor: 1 }, { id: "Secret" }],
  quests: [
    {
      name: "Reach the lighthouse",
      text: "It still “shines”.\\nFollow it.",
      parts: [
        { name: "Find a boat", current: true, hints: ["Look below.", "Try the pier."], hint: 1 },
        { name: "Collect the oars", count: [1, 2] },
        { name: "Greet the keeper", done: true },
        { name: "A secret", hidden: true, parts: [{ name: "In the secret" }] },
      ],
    },
    { name: "Hidden goal", hidden: true },
    { name: "Long over", done: true },
    { name: "The old plan", replaced: true },
  ],
  weapons: [
    {
      id: "PlayerNetGun",
      name: "Net Gun",
      slot: 1,
      loaded: 6,
      ammo: ["Net_Ammo", "Net_FireAmmo"],
      on: 1,
      held: true,
      upgrades: [
        { name: "Wider nets", texts: ["Wide", "Wider"], points: 2 },
        { name: "Not bought", texts: ["No"], points: 0 },
      ],
    },
    { id: "PlayerLantern", name: "Lantern", slot: 6 },
  ],
  bag: [
    ["Net_Ammo", 24],
    ["MedHypo", 2],
    ["Net_FireAmmo", 3],
    ["Net_FireAmmo", 4],
    ["BioAmmoHypo", 1],
    ["Rope", 9],
  ],
  items: { Net_Ammo: { name: "Nets", text: "Plain ones." }, Net_FireAmmo: { name: "Burning Nets" } },
  plasmidSlots: 2,
  tonicSlots: 1,
  genes: [
    { id: "SeaLegs_Tonic", name: "Sea Legs", text: "Walk on wet stone.", track: 2 },
    { id: "SparkBasicPlasmid", name: "Spark", text: "A spark.", effect: "A small spark.", worn: true },
    { id: "Odd_Tonic", unknown: true, track: 2 },
  ],
};
