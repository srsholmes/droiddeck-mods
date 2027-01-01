// What the screens say as they open, and with Hints on, from the fixtures.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, test, vi } from "vitest";
import { follow, noFight } from "../logic/battle.ts";
import type { Settings } from "../parts/settings.ts";
import { BattleScreen } from "./battle.tsx";
import { MapScreen } from "./map.tsx";

const now = vi.hoisted(() => ({ settings: {} as object, tables: undefined as object | undefined }));
vi.mock("../parts/settings.ts", () => ({ useSettings: () => now.settings, change: () => {} }));
vi.mock("../parts/art.tsx", () => ({ Painting: () => null, Pic: () => null, usePicture: () => undefined, useTables: () => now.tables }));
vi.mock("@mods/ui", async (real) => ({ ...(await real<object>()), useSize: () => ({ width: 468, height: 280 }) }));

const as = (settings: Settings) => (now.settings = settings);
const off: Settings = { hints: false, weakness: "always", ahead: true }; // what an older version may have stored must not matter
const on: Settings = { hints: true, weakness: "always", ahead: false };
const fiend = { id: 1, name: "Blue Element", maxHp: 1500, advice: "Long Scan text." };
beforeEach(() => {
  as(off);
  now.tables = { fiends: [{ ...fiend, sensor: "Short text." }], prize: () => undefined };
});

type Sent = Record<string, any>;
const topics = (fixture: string): Sent =>
  Object.fromEntries(readFileSync(join(import.meta.dirname, `../../fixtures/${fixture}.jsonl`), "utf8").trim().split("\n").map((l) => JSON.parse(l) as Sent).filter((m) => m.t).map((m) => [m.t, m])); // prettier-ignore
const html = (screen: ReactNode) => renderToStaticMarkup(screen);
const words = (screen: ReactNode) => html(screen).replace(/<[^>]*aria-label="([^"]*)"[^>]*>/g, " $1 ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " "); // prettier-ignore

function battle(fixture: string, change: (b: Sent) => void = () => {}) {
  const t = topics(fixture);
  change(t.battle);
  return <BattleScreen battle={t.battle} party={t.party} room={t.scene.room} fight={follow(noFight, t.battle, "battle")} />;
}
function map(fixture: string) {
  const { scene, map, here, seen, chests, party } = topics(fixture);
  return <MapScreen room={scene.room} area={scene.area} map={map} here={here} seen={seen} chests={chests} party={party} story={scene.story} broken={false} />;
}

test("a fight shows turns and the party; Hints add what the enemy is weak to and who can cast it", () => {
  const plain = words(battle("battle"));
  expect(plain).toMatch(/Now.*Tidus.*Blue Element.*Hints are off.*Tidus.*1,240.*MP 61/);
  expect(plain).not.toMatch(/1,500|Weak|Absorbs|Resists|Health|Thundara|cast/);
  as(on);
  const all = words(battle("battle"));
  expect(all).toMatch(/1,500.*Weak to Thunder.*Absorbs Water.*Lulu, next.*Thundara/);
  expect(all).not.toContain("Hints are off");
});

test("in the turn order a boss has no badge, and its helpers have their letters", () => {
  const turns = html(battle("battle-boss-helpers-hints-off"))
    .match(/<li.*?<\/li>/g)!
    .map((li) =>
      li
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim(),
    );
  expect(turns).toContain("Sinspawn Echuilles");
  expect(turns).toContain("B Sinscale");
});

test("without Hints, Scan and Sensor still show what they show in the game, but not who should act on it", () => {
  for (const known of [(b: Sent) => (b.sensor = true), (b: Sent) => b.enemies.forEach((e: Sent) => (e.scanned = true))]) {
    const told = words(battle("battle", known));
    expect(told).toMatch(/1,500.*Weak to Thunder/);
    expect(told).not.toMatch(/Thundara/);
  }
});

test("Sensor has its own text, and tells nothing of an enemy that is immune to it or not in the tables", () => {
  const sensor = (b: Sent) => (b.sensor = true);
  const scan = (b: Sent) => b.enemies.forEach((e: Sent) => (e.scanned = true));
  expect(words(battle("battle", sensor))).toMatch(/Weak to Thunder.*Short text/);
  expect(words(battle("battle", sensor))).not.toContain("Long Scan text");
  expect(words(battle("battle", scan))).toContain("Long Scan text");
  for (const tables of [{ fiends: [fiend] }, { fiends: [] }, undefined])
    for (const settings of [off, { ...on, weakness: "scan" } as Settings]) {
      now.tables = tables;
      as(settings);
      expect(words(battle("battle", sensor))).toContain("Sensor shows nothing here");
      expect(words(battle("battle", sensor))).not.toMatch(/1,500|Weak|Absorbs|Health|Long Scan|Thundara/);
      expect(words(battle("battle", scan))).toMatch(/1,500.*Weak to Thunder/);
    }
});

test("the map keeps the game's goal and what was taken; Hints add the rest", () => {
  const dots = (page: string) => page.includes('stroke-dasharray="0 11"');
  const plain = map("map");
  expect(words(plain)).toMatch(/Macalania Woods.*Save.*Hints are off.*Got it/);
  expect(words(plain)).not.toMatch(/Not opened|Someone has it|gift|Primer|Got this one|chests/i);
  expect(dots(html(plain))).toBe(false);
  for (const place of ["map-none", "map-no-chests", "map-fog"]) expect(words(map(place))).not.toMatch(/Primer|chests|opened|Next:/i);
  as(on);
  expect(words(map("map"))).toMatch(/Not opened.*Someone has it.*Got it/);
  expect(dots(html(map("map")))).toBe(true);
  expect(words(map("map-none"))).toMatch(/Primer II/);
  expect(words(map("map-no-chests"))).toMatch(/No chests to show/);
});

test("something to use has the game's pink X, with Hints or without; marks of unknown meaning have none", () => {
  for (const settings of [off, on]) {
    as(settings);
    expect(words(map("map-spot"))).toMatch(/Underwater Ruins.*Something to use/);
    expect(words(map("map"))).not.toContain("Something to use");
  }
});

test("ways out are green, a door as a dot and an edge as a line", () => {
  const greens = html(map("map-doors-hints-off")).match(/stroke="#8df0b8"/g);
  expect(greens).toHaveLength(2);
});
