import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { abilities } from "./abilities.ts";
import { areas } from "./areas.ts";
import { kindOf, pickups } from "./kinds.ts";
import { shards } from "./shards.ts";

/** The list the game part copies by. */
const list = readFileSync(join(import.meta.dirname, "../../game-src/picture-list.h"), "utf8");
const install = readFileSync(join(import.meta.dirname, "../../companion.json"), "utf8");

test("every picture the page asks for is copied by the game part", () => {
  const wanted = [
    ...Object.values(areas).map((a) => a.painting),
    ...Object.values(abilities).map((a) => a.texture),
    ...Object.values(shards).map((s) => s.texture),
    ...pickups.map((p) => p.texture),
    ...Array.from({ length: 80 }, (_, i) => kindOf(i)?.texture),
  ];
  for (const name of new Set(wanted)) if (name) expect(list).toContain(`"${name}"`);
});

test("every area has a map file, installed empty, and sensible bounds", () => {
  for (const [id, a] of Object.entries(areas)) {
    expect(list).toContain(`{${id}, "`);
    expect(readFileSync(join(import.meta.dirname, `../../game/ori-wotw-companion/map-${id}.bin`))).toHaveLength(0);
    expect(a.bounds[0]).toBeLessThan(a.bounds[2]);
    expect(a.bounds[1]).toBeLessThan(a.bounds[3]);
  }
  expect(install).toContain('"game/ori-wotw-companion"');
});

test("every shard has a picture of its own, the one the game's shard screen shows", () => {
  const textures = Object.values(shards).map((s) => s.texture);
  expect(new Set(textures).size).toBe(textures.length);
  expect(textures).not.toContain("ShardUnknown"); // the game's picture for no shard in particular
  expect([shards[1], shards[4], shards[13]].map((s) => [s!.name, s!.texture])).toEqual([
    ["Overcharge", "ShardReckless"],
    ["Bounty", "shardFocus"],
    ["Reckless", "reckless"],
  ]);
});

test("what a shard does fits on one line", () => {
  for (const s of Object.values(shards)) expect(s.does.length).toBeLessThanOrEqual(34);
});
