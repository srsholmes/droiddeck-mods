import { expect, test } from "vitest";
import { fromId, line, nameOf, paragraphs } from "./words.ts";

test("line ends, keys and pictures of buttons become words", () => {
  expect(paragraphs("Hold <Mapping=HandleReload> to wave.\\n\\nThen <Mapping=OpenWeaponMenu>,\\r\\nor <img src=Button_A>.")).toEqual([
    "Hold [reload] to wave.",
    "Then [open weapon menu],",
    "or [A].",
  ]);
  expect(line('<p align="center">Two\nlines</p>  here')).toBe("Two lines here");
});
test("no text is no paragraph", () => {
  expect(paragraphs(undefined)).toEqual([]);
  expect(paragraphs(" \\n ")).toEqual([]);
});
test("a thing without a name is called by its name in the files", () => {
  expect(fromId("Rivet_TrapAmmo")).toBe("Rivet Trap Ammo");
  expect(fromId("PlayerNetGun")).toBe("Net Gun");
  expect(fromId("SeaLegs_Tonic")).toBe("Sea Legs");
  expect(fromId("SparkBasicPlasmid")).toBe("Spark");
  expect(fromId("Player")).toBe("Player");
  expect(nameOf({ id: "Net_Ammo", name: " " })).toBe("Net Ammo");
});
