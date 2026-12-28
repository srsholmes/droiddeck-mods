import { road, type Blip, type Weapon } from "@mods/gta-de";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { SPRAY } from "../data/blips.ts";
import { LeftScreen } from "./left.tsx";
import { MapScreen } from "./map.tsx";
import { TommyScreen } from "./tommy.tsx";

const page = (at: "playing" | "menu", gun: Weapon) =>
  renderToStaticMarkup(
    <MapScreen
      me={{ x: 1, y: 2, z: 3 }}
      status={{ health: 86, money: 12450, wanted: 2, slot: gun.slot, weapons: [gun] }}
      blips={[]}
      finds={[]}
      hints={false}
      road={road("connected", { at }, "Vice City")}
    />,
  );
const gun = { slot: 3, type: 17, clip: 11, total: 91 };

test("money, health and ammo are shown only while they are of now", () => {
  expect(page("playing", gun)).toMatch(/\$12,450.*86.*11 .*\/ 80/s);
  for (const part of ["$12,450", "86", "/ 80"]) expect(page("menu", gun)).not.toContain(part);
});
test("fists and bats have no ammo", () => {
  expect(page("playing", { slot: 1, type: 6, clip: 1, total: 1 })).not.toContain("/ 0");
});
test("grenades are one number, the flamethrower a tenth, and a bat given twice has none", () => {
  expect(page("playing", { slot: 2, type: 12, clip: 1, total: 8 })).not.toContain("/ 7");
  expect(page("playing", { slot: 7, type: 31, clip: 500, total: 1500 })).toMatch(/50 .*\/ 100/s);
  const weapons = [gun, { slot: 1, type: 6, clip: 1, total: 2 }, { slot: 7, type: 31, clip: 500, total: 1500 }];
  const tiles = renderToStaticMarkup(<TommyScreen status={{ slot: 3, weapons }} />).match(/<li.*?<\/li>/gs)!;
  expect(tiles.map((t) => t.match(/>([^<]*)<\/span><\/li>/)![1])).toEqual(["\u00a0", "150"]);
});

const goes = (blip: Partial<Blip>, mission: boolean) =>
  renderToStaticMarkup(
    <MapScreen
      me={{ x: 0, y: 0, z: 0 }}
      status={{ mission }}
      blips={[{ id: 1, x: 300, y: 0, z: 0, icon: 0, kind: 4, colour: 0, ...blip }]}
      finds={[]}
      hints={false}
      road={road("connected", { at: "playing" }, "Vice City")}
    />,
  );
test("mission contacts are hidden during a mission, as in the game", () => {
  expect(goes({ kind: 5 }, false)).toContain("300 m");
  expect(goes({ kind: 5 }, true)).not.toContain("300 m");
  expect(goes({ kind: 4 }, true)).toContain("300 m");
});
test("on arrival it says so in words that fit", () => {
  expect(goes({ x: 10 }, true)).toContain("You are there");
  expect(goes({ x: 10 }, true)).not.toContain("to the next place");
});

const chased = (hints: boolean) =>
  renderToStaticMarkup(
    <MapScreen
      me={{ x: 0, y: 0, z: 0 }}
      status={{ wanted: 2, health: 20 }}
      blips={[
        { id: 1, x: 300, y: 0, z: 0, icon: SPRAY, kind: 4, colour: 0 },
        { id: 2, x: 700, y: 0, z: 0, icon: 0, kind: 4, colour: 0, waypoint: true },
      ]}
      finds={[]}
      hints={hints}
      road={road("connected", { at: "playing" }, "Vice City")}
    />,
  );
test("the way to the spray shop and what to do are told only with hints on", () => {
  expect(chased(false)).toMatch(/700 m.*to your mark.*Nearly dead</s);
  expect(chased(false)).not.toMatch(/spray shop|hide/);
  expect(chased(true)).toMatch(/300 m.*to the spray shop.*Nearly dead: hide/s);
});
test("what the next packages bring is told only with hints on", () => {
  const left = (found: number, hints: boolean) =>
    renderToStaticMarkup(<LeftScreen groups={[{ kind: "packages", total: 100, left: 100 - found, found, items: [] }]} hints={hints} />);
  for (let found = 0; found < 100; found += 10) {
    expect(left(found, false)).toContain(`${100 - found} left to find`);
    expect(left(found, false)).not.toMatch(/more:|safehouses|Starfish|Baxter/);
  }
  expect(left(0, true)).toMatch(/10 more:.*Body armour.*at your safehouses/s);
  expect(left(100, false)).toContain("The city is yours");
});
