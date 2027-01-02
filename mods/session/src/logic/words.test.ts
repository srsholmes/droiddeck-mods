import { expect, test } from "vitest";
import { placeOf, plain, shortNames } from "./words.ts";

test("a map without a name from the game goes by its file", () => {
  expect(placeOf({ level: "My_Custom_Park" })).toBe("My Custom Park");
  expect(placeOf({ level: "Yard", name: "The Old Yard" })).toBe("The Old Yard");
  expect(placeOf({ level: "__" })).toBe("__");
});
test("a long name of a map is cut to what fits on the sticker", () => {
  expect(placeOf({ level: "My_Very_Long_Custom_Downtown_Plaza_Map_v12" })).toBe("My Very Long Custom…");
  expect(placeOf({ level: "x", name: "Financial District" })).toBe("Financial District");
});
test("what the game fills into its texts is left out", () => {
  expect(plain("Ollie over the can: {CURRENTCOUNT} of 3")).toBe("Ollie over the can ×3");
  expect(plain("{CURRENTCOUNT} out of {TARGETCOUNT} ledges")).toBe("… ledges");
  expect(plain("{CURRENTCOUNT} of 5 ledges")).toBe("5 ledges");
  expect(plain('Press <button key="Jump"/> to <b>jump</b>')).toBe("Press to jump");
  expect(plain("Land it - ")).toBe("Land it");
  expect([plain("{GONE}"), plain(" "), plain(undefined)]).toEqual(["…", undefined, undefined]);
});

test("a level goes by its name, with the city only where two have the same", () => {
  expect(shortNames({ a: "ABC - Old Mill", b: "XYZ - Harbour", c: "ABC - Harbour", d: "My Park", e: "Gap - Town", f: "ABC - Pier 9" })).toEqual({ a: "Old Mill", b: "Harbour, XYZ", c: "Harbour, ABC", d: "My Park", e: "Gap - Town", f: "Pier 9" }); // prettier-ignore
});
