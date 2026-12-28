import { expect, test } from "vitest";
import { districtAt, namesThatFit, readDistricts } from "./districts.ts";

const text =
  "zone\r\nDTOWN, 0, -100, -100, 0.0, 100, 100, 300.0, 1\r\nJUNKY, 1, 50, 50, 0.0, 0, 0, 300.0, 1\r\nNEW, 0, 0, 0, 0, 900, 900, 9, 1\r\nHAITI, broken\r\nend\r\n";

test("knows the districts and skips everything else", () => {
  expect(readDistricts(text)).toEqual([
    { name: "Downtown", box: [-100, -100, 100, 100] },
    { name: "Junkyard", box: [0, 0, 50, 50] },
  ]);
  expect(readDistricts(undefined)).toEqual([]);
});
test("the smallest one around a place wins; at sea there is none", () => {
  const all = readDistricts(text);
  expect(districtAt(all, { x: 10, y: 10 })).toBe("Junkyard");
  expect(districtAt(all, { x: -10, y: 10 })).toBe("Downtown");
  expect(districtAt(all, { x: 500, y: 0 })).toBeUndefined();
});
test("names that would lie on each other: the larger district keeps its name", () => {
  const all = readDistricts(text);
  expect(namesThatFit(all, 0.1).map((l) => l.text)).toEqual(["Downtown"]);
  expect(namesThatFit(all, 5).map((l) => l.text)).toEqual(["Downtown", "Junkyard"]);
});
