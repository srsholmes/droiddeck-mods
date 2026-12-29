import { road, type Blip, type Status } from "@mods/gta-de";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { SPRAY } from "../data/blips.ts";
import { MapScreen } from "./map.tsx";
import { StatusScreen } from "./status.tsx";

test("money, time, stars and health are shown only while they are of now", () => {
  const status = { health: 86, money: 12450, wanted: 2, clock: { h: 21, m: 40 } };
  const page = (at: "playing" | "menu") =>
    renderToStaticMarkup(
      <MapScreen me={{ x: 1, y: 2, z: 3 }} status={status} blips={[]} finds={[]} hints={false} road={road("connected", { at }, "San Andreas")} />,
    );
  const parts = ["$12,450", "21:40", "Wanted level 2", "Health"];
  expect(parts.filter((p) => page("playing").includes(p))).toEqual(parts);
  expect(parts.filter((p) => page("menu").includes(p))).toEqual([]);
});

test("a bar is full only at the most the game allows", () => {
  const page = (status: Status) =>
    renderToStaticMarkup(
      <MapScreen me={{ x: 1, y: 2, z: 3 }} status={status} blips={[]} finds={[]} hints={false} road={road("connected", { at: "playing" }, "San Andreas")} />,
    ) + renderToStaticMarkup(<StatusScreen status={status} />);
  const ends = (html: string) => [...html.matchAll(/aria-label="(\w+)"[^>]*aria-valuemax="(\d+)"/g)].map((m) => `${m[1]} ${m[2]}`);
  expect(ends(page({ health: 100, maxHealth: 176, armour: 100, maxArmour: 150 }))).toEqual(["Health 176", "Armour 150", "Health 176", "Armour 150"]);
  expect(ends(page({ health: 88, armour: 120 }))).toEqual(["Health 100", "Armour 120", "Health 100", "Armour 120"]); // the most is not known
});

const goes = (status: Status, blips: Partial<Blip>[], hints = false) =>
  renderToStaticMarkup(
    <MapScreen
      me={{ x: 0, y: 0, z: 0 }}
      status={status}
      blips={blips.map((b, id) => ({ id, x: 300, y: 0, z: 0, icon: 0, kind: 4, colour: 0, ...b }))}
      finds={[]}
      road={road("connected", { at: "playing" }, "San Andreas")}
      hints={hints}
    />,
  );
test("mission contacts are hidden during a mission, as in the game", () => {
  expect(goes({ mission: false }, [{ kind: 5 }])).toContain("300 m");
  expect(goes({ mission: true }, [{ kind: 5 }])).not.toContain("300 m");
  expect(goes({ mission: true }, [{ kind: 4 }])).toContain("300 m");
});
test("with stars the way to the spray shop is shown only with hints on", () => {
  const blips = [{ icon: SPRAY }, { x: 700, icon: 41, waypoint: true }];
  expect(goes({ wanted: 2 }, blips)).toMatch(/700 m.*Your waypoint/s);
  expect(goes({ wanted: 2 }, blips)).not.toContain("Nearest Pay");
  expect(goes({ wanted: 2 }, blips, true)).toMatch(/300 m.*Nearest Pay/s);
});
