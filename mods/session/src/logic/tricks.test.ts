import { expect, test } from "vitest";
import { baseOf, quietName, wordsOf } from "./tricks.ts";

test("the makers' names become words", () => {
  const known = ["Mill House", "Old Park", "Nobody's Cup / Skateshop"];
  for (const [raw, words] of [
    ["MillHouseCurvedRail", "Mill House curved rail"],
    ["CItyBarn_5Stair", "City barn 5 stair"],
    ["Philly_MillHouse7Stair", "Mill House 7 stair"],
    ["MillHouse_Legde1", "Mill House ledge"],
    ["OldPondLedge3", "Old pond ledge"],
    ["PhillyOldParkTallLedge2", "Old Park tall ledge"],
    ["Kerb2WallPhillyLedge", "Kerb to wall ledge"],
    ["TallPhlStep2Bank", "Tall step to bank"],
    ["Ann5050", "Ann 50-50"],
    ["QRGate_TallLedge1", "QR gate tall ledge"],
    ["PhlHandiCapGate", "Handicap gate"],
    ["AnnPhillyKerbSpot", "Ann kerb"],
    ["Barn14Set", "Barn 14 set"],
    ["BarnBench", "Barn bench"],
    ["The Odd Five", "The odd five"],
    ["Philly", "Philly"],
  ] as const)
    expect(wordsOf(raw, known)).toBe(words);
});

test("a start and an end of a place have one name", () => {
  expect(["HubbaStart", "HubbaEnd", "GapLanding2", "GapStart2", "Bench", "Start"].map(baseOf)).toEqual(["Hubba", "Hubba", "Gap2", "Gap2", "Bench", "Start"]);
});

test("a name without the trick and without who did it", () => {
  const quiet = (name: string, ...who: (string | undefined)[]) => quietName(name, who, ["Mill House"]);
  expect(["Manny gap", "Gate grind", "Grind to gap ledge", "Ann 50-50", "5 0 kerb", "Kickflip gap 2", "Nollie", "Manual pad"].map((n) => quiet(n, "Ann Example"))).toEqual(
    ["Gap", "Gate", "Gap ledge", undefined, "Kerb", "Gap 2", undefined, "Pad"],
  ); // prettier-ignore
  expect(quiet("Mill House slide rail", "Bo Mill")).toBe("Mill House rail"); // the place, not the person
  expect([quiet("The sampy gap", "Bo Sampyson"), quiet("Samples ledge", "Bo Sample")]).toEqual(["Gap", "Ledge"]);
  expect([quiet("Barn 14 set", "Bo Sample"), quiet("16", "Bo")]).toEqual(["Barn 14 set", undefined]);
  expect([quiet("Sample ledge", ""), quiet("Long ledge", "")]).toEqual(["Ledge", "Long ledge"]); // the game does not say who
  expect(quietName("Parker ledge", ["Bo Parker"], ["Park"])).toBe("Ledge"); // a park is not in him
  expect(quietName("Old Mill House grind", ["Ann"], ["Mill", "Old Mill House"])).toBe("Old Mill House");
  expect([quiet("Bank to wall", "Eli Banks"), quiet("Example rail", undefined)]).toEqual(["Bank to wall", "Rail"]);
});
