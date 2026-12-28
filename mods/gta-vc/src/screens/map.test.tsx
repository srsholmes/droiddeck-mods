import { road, type Weapon } from "@mods/gta-de";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { MapScreen } from "./map.tsx";

const page = (at: "playing" | "menu", gun: Weapon) =>
  renderToStaticMarkup(
    <MapScreen
      me={{ x: 1, y: 2, z: 3 }}
      status={{ health: 86, money: 12450, wanted: 2, slot: gun.slot, weapons: [gun] }}
      blips={[]}
      finds={[]}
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
