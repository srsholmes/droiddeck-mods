import { road, type Status } from "@mods/gta-de";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { MapScreen } from "./map.tsx";
import { StatusScreen } from "./status.tsx";

test("money, time, stars and health are shown only while they are of now", () => {
  const status = { health: 86, money: 12450, wanted: 2, clock: { h: 21, m: 40 } };
  const page = (at: "playing" | "menu") =>
    renderToStaticMarkup(<MapScreen me={{ x: 1, y: 2, z: 3 }} status={status} blips={[]} finds={[]} road={road("connected", { at }, "San Andreas")} />);
  const parts = ["$12,450", "21:40", "Wanted level 2", "Health"];
  expect(parts.filter((p) => page("playing").includes(p))).toEqual(parts);
  expect(parts.filter((p) => page("menu").includes(p))).toEqual([]);
});

test("a bar is full only at the most the game allows", () => {
  const page = (status: Status) =>
    renderToStaticMarkup(
      <MapScreen me={{ x: 1, y: 2, z: 3 }} status={status} blips={[]} finds={[]} road={road("connected", { at: "playing" }, "San Andreas")} />,
    ) + renderToStaticMarkup(<StatusScreen status={status} />);
  const ends = (html: string) => [...html.matchAll(/aria-label="(\w+)"[^>]*aria-valuemax="(\d+)"/g)].map((m) => `${m[1]} ${m[2]}`);
  expect(ends(page({ health: 100, maxHealth: 176, armour: 100, maxArmour: 150 }))).toEqual(["Health 176", "Armour 150", "Health 176", "Armour 150"]);
  expect(ends(page({ health: 88, armour: 120 }))).toEqual(["Health 100", "Armour 120", "Health 100", "Armour 120"]); // the most is not known
});
