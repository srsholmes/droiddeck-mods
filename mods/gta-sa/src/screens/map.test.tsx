import { road } from "@mods/gta-de";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { MapScreen } from "./map.tsx";

test("money, time, stars and health are shown only while they are of now", () => {
  const status = { health: 86, money: 12450, wanted: 2, clock: { h: 21, m: 40 } };
  const page = (at: "playing" | "menu") =>
    renderToStaticMarkup(<MapScreen me={{ x: 1, y: 2, z: 3 }} status={status} blips={[]} finds={[]} road={road("connected", { at }, "San Andreas")} />);
  const parts = ["$12,450", "21:40", "Wanted level 2", "Health"];
  expect(parts.filter((p) => page("playing").includes(p))).toEqual(parts);
  expect(parts.filter((p) => page("menu").includes(p))).toEqual([]);
});
