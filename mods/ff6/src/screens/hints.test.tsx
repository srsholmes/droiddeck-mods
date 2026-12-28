// What the screens say as they open, and with Hints on.
import { renderToStaticMarkup } from "react-dom/server";
import type { ReactNode } from "react";
import { expect, test, vi } from "vitest";
import type { LoadedRoom } from "../art/hooks.ts";
import type { Enemy, Member } from "../logic/battle.ts";
import type { Tables } from "../logic/tables.ts";
import { get } from "../settings.ts";
import { BattleScreen } from "./battle.tsx";
import { MagicScreen } from "./magic.tsx";
import { MapScreen } from "./map.tsx";

vi.mock("../art/hooks.ts", () => ({ usePicture: () => undefined }));
vi.mock("../art/paint.ts", () => ({ paintRegion: () => undefined, paintScene: () => {} }));
vi.stubGlobal("window", { devicePixelRatio: 1 }); // there is no browser here

const words = (screen: ReactNode) => renderToStaticMarkup(screen).replace(/<[^>]*aria-label="([^"]*)"[^>]*>/g, " $1 ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " "); // prettier-ignore
const tables: Tables = {
  rooms: new Map(),
  backdrops: new Map(),
  text: new Map(),
  names: new Map([[62, "Quill"], [70, "Jolt"], [71, "Murk"]]), // prettier-ignore
  espers: new Map([[62, [{ spell: 70, rate: 5 }, { spell: 71, rate: 1 }]]]), // prettier-ignore
  skills: new Map([[1, { name: "Spark", element: 1, power: 20, mp: 4, kind: "magic" }]]),
  monsters: new Map([
    [264, { name: "Grumbler", boss: true, level: 1, hp: 3270, res: [[1, 1], [6, 4]], steal: { common: "Ring", rare: "Glove" } }], // prettier-ignore
    [12, { name: "Rat", boss: false, level: 1, hp: 50, res: [], steal: {} }],
  ]),
};
const party: Member[] = [
  { id: 1, name: "Terra", level: 21, hp: 612, maxHp: 745, mp: 118, commands: [7], skills: [[1, 100]] },
  { id: 2, name: "Locke", level: 20, hp: 688, maxHp: 702, mp: 41, commands: [10], esper: 62 },
];
const enemies: Enemy[] = [
  { uid: 1, id: 12, hp: 50, maxHp: 50 },
  { uid: 2, id: 264, hp: 2410, maxHp: 3270, robbed: false },
];
const extra = { setup: null, menu: null };

test("Hints are off until turned on", () => {
  expect(get()).toEqual({ hints: false });
});

test("a fight says who stands there and how the party does; Hints add the rest", () => {
  const fight = (hints: boolean) => words(<BattleScreen enemies={enemies} party={party} bag={new Map()} tables={tables} hints={hints} {...extra} />);
  const plain = fight(false);
  expect(plain).toMatch(/^ Rat .*Terra .*612 .*745.*118 MP.*Against Rat .*Hints are off/);
  expect(plain).not.toMatch(/Grumbler|Next of/); // with a boss there, the others may not have come yet
  expect(plain).not.toMatch(/2,?410|3,?270|Weak|Absorb|Fire|Poison|[Ss]teal|Ring|Glove|Spark|tip/);
  const all = fight(true);
  expect(all).toMatch(/^ Grumbler .*2,410.*3,270.*Weak to.*Absorbs.*Steal first.*Ring, rarely Glove.*Guide tip/); // the boss is brought to the front
  expect(all).not.toContain("Hints are off");
});

test("without a boss everyone you face is named", () => {
  const rats = [enemies[0]!, { ...enemies[0]!, uid: 3 }];
  expect(words(<BattleScreen enemies={rats} party={party} bag={new Map()} tables={tables} hints={false} {...extra} />)).toMatch(/Next of 2.*Against 2 x Rat/);
});

test("the map counts no chests and warns of nothing; Hints do", () => {
  const map = { width: 40, height: 40, sheets: [], layers: [], chests: [{ x: 3, y: 3, flag: 1 }], exits: [], frames: [] };
  const room: LoadedRoom = { id: "r", map, sheets: new Map(), sea: false, placeChests: [1, 2] };
  const flags = { story: "00000000", treasure: "00000000" };
  const show = (hints: boolean) => words(<MapScreen info={{ room: "r", bundle: "b", area: 1, title: "Mine" }} room={room} player={{ x: 5, y: 5 }} party={party} flags={flags} hints={hints} {...extra} />); // prettier-ignore
  const plain = show(false);
  expect(plain).toMatch(/Mine.*Terra.*612.*Locke.*688.*Hints are off/);
  expect(plain).not.toMatch(/chest|left|closes|whole room/i);
  expect(show(true)).toMatch(/Show the whole room.*1 left here.*2 in this place.*1 chest left in this room/);
});

test("Magic shows what is learned, and nudges only with Hints", () => {
  const magic = (hints: boolean, who = party) => words(<MagicScreen party={who} tables={tables} hints={hints} menu={null} />);
  expect(magic(false)).toMatch(/Terra.*Spells.*Spark.*1 learned/);
  expect(magic(false)).not.toMatch(/closest|to go|Give/);
  expect(magic(true)).toMatch(/Locke is closest: Jolt.*20 Magic AP to go/);
  // before the story brings espers, they are not mentioned
  expect(magic(false, [party[0]!])).not.toMatch(/esper/i);
});
