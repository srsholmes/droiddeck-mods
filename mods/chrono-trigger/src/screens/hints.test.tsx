// What the screens say as they open, and with Hints on, from the fixtures.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, test, vi } from "vitest";
import type { Tables, Tech } from "../art/tables.ts";
import { HEROES } from "../data/heroes.ts";
import { follow, nothingSeen } from "../logic/advice.ts";
import type { Settings } from "../parts/settings.ts";
import { BattleScreen } from "./battle.tsx";
import { JourneyScreen } from "./journey.tsx";
import { PartyScreen } from "./party.tsx";

const now = vi.hoisted(() => ({ settings: {} as object, tables: undefined as object | undefined }));
vi.mock("../parts/settings.ts", () => ({ useSettings: () => now.settings, change: () => {} }));
vi.mock("../parts/art.tsx", () => ({
  usePicture: () => undefined,
  useTables: () => now.tables,
  Pixels: () => null,
  Face: () => null,
  ElementIcon: () => null,
  Window: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.stubGlobal("window", { innerWidth: 538, innerHeight: 405 });

const tech = (id: number, name: string, hero: number, needs: number, elements = 0): Tech => ({ id, name, power: 20, elements, reach: "one", magic: elements > 0, by: [{ hero, needs, mp: 1 }] }); // prettier-ignore
const monsters = Array.from({ length: 256 }, (_, i) => (i === 126 ? "Mudbeast" : i === 215 || i === 216 ? "Spawn" : `Monster ${i}`));
const rooms = Array.from({ length: 512 }, () => ({ name: "Old Cave", bank: 41, chests: [600, 601] }));
const tables: Tables = {
  monsters,
  charms: new Map([[126, "Mermaid Helm"]]),
  rooms,
  techs: [tech(1, "Slash", 0, 1), tech(2, "Ember", 2, 1, 8), tech(3, "Storm", 0, 5)],
};
const off: Settings = { hints: false, health: true, ahead: true }; // what an older version stored must not matter
const on: Settings = { hints: true, health: false, ahead: false };
beforeEach(() => {
  now.settings = off;
  now.tables = tables;
});

type Sent = Record<string, any>;
const topics = (fixture: string): Sent =>
  Object.fromEntries(readFileSync(join(import.meta.dirname, `../../fixtures/${fixture}.jsonl`), "utf8").trim().split("\n").map((l) => JSON.parse(l) as Sent).filter((m) => m.t).map((m) => [m.t, m])); // prettier-ignore
const words = (screen: ReactNode) => renderToStaticMarkup(screen).replace(/<[^>]+>/g, " ").replace(/\s+/g, " "); // prettier-ignore
const names = new Map(HEROES.map((h, id) => [id, h.name]));
const known = (t: Sent) => new Map<number, number>(t.party.members.map((m: Sent) => [m.id, m.techs]));
const battle = (fixture: string) => {
  const t = topics(fixture);
  return words(<BattleScreen battle={t.battle} met={follow(nothingSeen, undefined, t.battle).met} known={known(t)} names={names} />);
};
const journey = (fixture: string, from?: Tables) => {
  const t = topics(fixture);
  return words(<JourneyScreen save={t.save} room={t.place?.room} tables={from} front={t.party.members.filter((m: Sent) => m.front)} names={names} />);
};
const party = (fixture: string) => {
  const t = topics(fixture);
  return words(<PartyScreen members={t.party.members} story={t.save.story} tables={tables} known={known(t)} names={names} />);
};

test("a fight shows the monster and the party; Hints add weakness, techs and tips", () => {
  expect(battle("battle-weakness")).toMatch(/Mudbeast.*Hints are off.*Crono.*412\/466.*MP 41\/52/);
  expect(battle("battle-weakness")).not.toMatch(/3200|5000|[Ww]eak|Fire|Water|Charm|Ember|Slash|tech|Hit/);
  expect(battle("battle-shell-strikes-back")).toMatch(/Spawn shell.*Hints are off/); // the game's own first, not the one to hit
  expect(battle("battle-shell-strikes-back")).not.toMatch(/Tip|strikes|weakness/);
  now.settings = on;
  expect(battle("battle-weakness")).toMatch(/Weak to.*Fire.*Water does nothing.*Charm: Mermaid Helm.*Lucca: Ember/);
  expect(battle("battle-shell-strikes-back")).toMatch(/Spawn head.*Tip.*Hit the head/);
});

test("health the game shows itself needs no Hints", () => {
  expect(battle("battle-no-weakness-hp-shown")).toMatch(/HP 1220\/2100/);
});

test("Journey names the place and nothing left there or ahead; Hints do", () => {
  for (const f of ["place-chests-left", "place-closes-soon", "late-side-stories", "world-map"]) {
    expect(journey(f, tables)).toMatch(/Hints are off.*MP/);
    expect(journey(f, tables)).not.toMatch(/chest|left|Left|[Cc]loses|[Nn]ext|Side stories|Rainbow/);
  }
  expect(journey("place-chests-left", tables)).toMatch(/600 A\.D\..*Old Cave/);
  now.settings = on;
  expect(journey("place-chests-left", tables)).toMatch(/2 chests in this room.*Where to next/);
  now.settings = off;
  expect(journey("place-closes-soon")).not.toMatch(/Closes/);
  now.settings = on;
  expect(journey("place-closes-soon")).toMatch(/Closes soon/);
  expect(journey("late-side-stories", tables)).toMatch(/Side stories/);
});

test("Party shows what is learned; Hints add what comes", () => {
  expect(party("place-chests-left")).toMatch(/Crono.*techs known.*Hints are off/);
  expect(party("place-chests-left")).not.toMatch(/Next|TP|Storm|Spekkio|story/);
  now.settings = on;
  expect(party("place-chests-left")).toMatch(/Next/);
});

test("the next tech shows the points still missing, as the game does, not its whole price", () => {
  now.settings = on;
  const hero = { id: 3, front: true, level: 30, hp: 500, maxHp: 500, mp: 40, maxMp: 40, techs: 5 };
  const page = (tp?: number) =>
    words(<PartyScreen members={[{ ...hero, ...(tp && { tp }) }]} story={200} tables={tables} known={new Map([[3, 5]])} names={names} />);
  expect(page(230)).toMatch(/Next: .*230 TP/);
  expect(page()).toMatch(/Next: .*600 TP/);
});
