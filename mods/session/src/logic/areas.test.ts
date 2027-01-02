import { expect, test } from "vitest";
import { areasOf, namesAt } from "./areas.ts";

const mark = (name: string, x = 0, y = 0) => ({ kind: "challenge" as const, name, at: [[x, y, 0] as const] });

test("a square is called what many things on it are called after", () => {
  const park = ["OldOak_LedgeStart", "OldOakBench2", "OldOak3StairStart", "OldOak_Gap", "OldOakOutLedge"].map((n, i) => mark(n, i * 5, 10));
  expect(areasOf([...park, mark("RedHouseStair", 200)])).toEqual([{ name: "Old Oak", at: [10, 10, 0] }]);
  expect(areasOf(park.slice(0, 3))).toEqual([]);
});
test("one word is enough when it is a name, and what stands anywhere is none", () => {
  expect(areasOf(["MillBench", "MillIron", "MillStairs", "MillTopHat"].map((n, i) => mark(n, i))).map((a) => a.name)).toEqual(["Mill"]);
  expect(areasOf(["LedgeA", "LedgeBig", "LedgeOut", "LedgeTwo", "StreetLedge"].map((n, i) => mark(n, i)))).toEqual([]);
});
test("no square is called after a trick or after whoever did one there, unless the game's own map has that name", () => {
  const four = (word: string) => ["Ledge", "Bench", "Stairs", "Gap"].map((n, i) => mark(word + n, i));
  const names = (word: string, who: (string | undefined)[], stop?: string) =>
    areasOf([...four(word), ...(stop ? [{ kind: "stop" as const, name: stop, at: [[0, 0, 0] as const] }] : [])], who).map((a) => a.name);
  expect([names("Tailslide", []), names("Kickflip", ["Bo Sample"])]).toEqual([[], []]);
  expect([names("Sample", ["Bo Sample"]), names("Sampy", ["Bo Sampyson"]), names("Sample", ["Ann Example & Bo Sample"])]).toEqual([[], [], []]);
  expect([names("Mill", [undefined]), names("Mill", [""]), names("Mill", ["Bo Sample"])]).toEqual([[], [], ["Mill"]]);
  expect([names("Sample", ["Bo Sample"], "Sample Square"), names("Mill", [undefined], "The Mill")]).toEqual([["Sample"], ["Mill"]]);
  expect(names("Mill", ["Bo Sample Old Mill line"])).toEqual(["Mill"]); // the game writes places there too
});
test("things all over the town do not make a place", () => {
  expect(areasOf(["MillBench", "MillIron", "MillStairs", "MillTopHat"].map((n, i) => mark(n, i * 400)))).toEqual([]);
});

test("on the map a name stands at a stop of the game, never between the spots", () => {
  const mill = ["MillBench", "MillIron", "MillStairs", "MillTopHat"].map((n, i) => mark(n, i));
  const stop = (name: string, x: number) => ({ kind: "stop" as const, name, at: [[x, 0, 0] as const] });
  expect(namesAt(mill)).toEqual([]);
  expect(namesAt([...mill, stop("Square", 40), stop("Far", 90)])).toEqual([{ name: "Mill", at: [40, 0, 0] }]);
  expect(namesAt([...mill, stop("Square", 40), stop("Old Mill Yard", 90)])[0]!.at).toEqual([90, 0, 0]);
  expect(namesAt([...mill, stop("Mill", 90)])).toEqual([]); // its plate says it
  expect(namesAt([...mill, stop("Far", 500)])).toEqual([]);
});
