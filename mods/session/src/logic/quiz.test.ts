import { expect, test } from "vitest";
import type { Mark } from "./level.ts";
import { citiesOf, cityOf, featOf, hear, isTold, sortOf, type Classic } from "./quiz.ts";

const classic = (id: string, route?: [string, string][], level = "Town"): Classic => ({ id, level, title: `Ann - ${id}`, text: `Ann - ${id} - Tape`, ...(route && { route }) }); // prettier-ignore
const at = (name: string, x: number, y = 0): Mark => ({ kind: "challenge", name, at: [[x, y, 0]] });

test("who did what, in whichever of the two texts the game says it", () => {
  const f = (title: string, text: string) => featOf({ id: "x", title, text }, false);
  expect(f("Ann - Tape", "Ann - Kickflip - Tape")).toMatchObject({ who: "Ann", what: "Kickflip", where: "Tape" });
  expect(f("Ann - Tape", "Ann - Kickflip")).toMatchObject({ who: "Ann", what: "Kickflip", where: "Tape" });
  expect(f("Ann - Kickflip", "Old wall")).toMatchObject({ who: "Ann", what: "Kickflip" });
  expect(featOf({ id: "x" }, true)).toMatchObject({ what: "No words for this one yet", done: true });
});

test("tricks are gathered by where they start, the most first, and lines without a place last", () => {
  const marks = [at("WallGapStart", 0), at("WallGapEnd", 5), at("RedLedge", 80)];
  const list = [classic("a"), classic("b"), classic("c"), classic("d", [["RedLedge", "RedLedge"]]), classic("e", [["WallGapStart", "WallGapEnd"]]), classic("f", [["WallGapStart", "WallGapEnd"]])]; // prettier-ignore
  const city = cityOf("Town", [...list, classic("z", undefined, "Other")], new Set(["e", "a"]), marks);
  expect(city.spots.map((s) => [s.name, s.sort, s.done, s.feats.length])).toEqual([["Wall gap", "gap", 1, 2], ["Red ledge", "ledge", 0, 1], ["Lines, anywhere", "line", 1, 3]]); // prettier-ignore
  expect([city.tricks, city.done]).toEqual([6, 2]);
  expect([city.spots[0]!.at, city.spots[0]!.to, city.spots[1]!.to]).toEqual([[0, 0, 0], [5, 0, 0], undefined]); // prettier-ignore
});

test("starts that are almost the same are one spot, and two of one name are told apart", () => {
  const marks = [at("WallA", 0), at("WallB", 4), at("Wall_3", 90), at("Wall_4", 200)];
  const spots = cityOf("Town", ["WallA", "WallB", "Wall_3", "Wall_4"].map((n) => classic(n, [[n, n]])), new Set(), marks).spots; // prettier-ignore
  expect(spots).toHaveLength(3);
  expect(new Set(spots.map((s) => s.name)).size).toBe(3);
});

test("a level whose marks were not read yet has spots, without places", () => {
  expect(cityOf("Town", [classic("a", [["WallGapStart", "WallGapEnd"]])], new Set()).spots).toMatchObject([{ name: "Wall gap", at: undefined }]);
});

test("this level first, then those with the most", () => {
  const all = [classic("a", undefined, "B"), classic("b", undefined, "C"), classic("c", undefined, "C"), classic("d", undefined, "A")];
  expect(citiesOf(all, new Set(), "A", () => undefined).map((c) => c.level)).toEqual(["A", "C", "B"]);
});

test("what a spot is: by its name, or by what is done there", () => {
  const some = (what: string) => [{ what }, { what }, { what: "Ollie" }];
  expect(["Old 7 stair", "Round handrail", "Long bench", "Manual pad", "Bank to wall"].map((n) => sortOf(n, []))).toEqual(["gap", "rail", "ledge", "manual", "bank"]); // prettier-ignore
  expect([sortOf("Mill", some("Bs Tailslide")), sortOf("Mill", some("Kickflip")), sortOf("Mill", some("Nose Manual"))]).toEqual(["ledge", "gap", "manual"]);
});

test("news is what was done while somebody read along, and only once", () => {
  const first = hear(undefined, ["a"]);
  expect(first.news).toEqual([]);
  const second = hear(first.heard, ["a", "b"]);
  expect(second.news).toEqual(["b"]);
  expect(hear(second.heard, ["a"]).news).toEqual([]);
  expect(hear(hear(second.heard, ["a"]).heard, ["a", "b"]).news).toEqual([]); // it was only missing for a moment
  const pause = hear(second.heard, undefined);
  expect(hear(pause.heard, ["a", "b", "c"]).news).toEqual([]);
});

test("one spot of a level is no spot of another, also the lines without a place", () => {
  const keys = ["Town", "Mill"].flatMap((l) => cityOf(l, [classic("a", undefined, l), classic("b", [["Wall", "Wall"]], l)], new Set()).spots.map((s) => s.key));
  expect(new Set(keys).size).toBe(4);
});

test("the name and the picture of a spot tell neither trick nor person until that is asked for", () => {
  const by = (who: string, what: string, place: string): Classic => ({ id: `${who}${place}`, level: "Town", text: `${who} - ${what} - Tape`, route: [[place, place]] }); // prettier-ignore
  const { spots } = cityOf("Town", [by("Ann Example", "Fs 50-50", "Ann5050Start"), by("Bo Samplemann", "Ollie", "TheSampleGap"), by("Bo Samplemann", "Bs Tailslide", "MillGrind"), by("Cy Madeup", "Ollie", "MannyLedge"), by("Cy Madeup", "Ollie", "OutLedge"), by("Cy Madeup", "Ollie", "NosegrindLedge")], new Set()); // prettier-ignore
  const of = (told: string) => spots.find((s) => s.told.name === told)!;
  expect([of("Ann 50-50").name, of("Ann 50-50").sort, of("Ann 50-50").told.sort]).toEqual(["Spot", "spot", "ledge"]);
  expect([of("The sample gap").name, of("The sample gap").sort]).toEqual(["Gap", "gap"]);
  expect([of("Mill grind").name, of("Mill grind").sort, of("Mill grind").told.sort]).toEqual(["Mill", "spot", "ledge"]);
  expect([of("Manny ledge").name, of("Nosegrind ledge").name, of("Out ledge").name].sort()).toEqual(["Ledge", "Ledge 2", "Out ledge"]);
  const s = of("Mill grind");
  expect([isTold(s, "show", new Set()), isTold(s, "show", new Set([s.key])), isTold(s, "reveal", new Set()), isTold({ ...s, done: 1 }, "show", new Set())]).toEqual([false, true, true, true]); // prettier-ignore
});

test("while nobody knows yet who did it, a name that could be theirs is left out", () => {
  const unread: Classic = { id: "x", level: "Town", route: [["ExampleLongLedge", "ExampleLongLedge"]] };
  expect(cityOf("Town", [unread], new Set()).spots[0]!.name).toBe("Long ledge");
});

test("the name of a square keeps its capitals in the names of its spots", () => {
  const marks = ["RedOakLedge", "RedOakBench", "RedOakGap", "RedOakStair"].map((n, i) => at(n, i * 20));
  expect(cityOf("Town", [classic("a", [["RedOakGap", "RedOakGap"]])], new Set(), marks).spots[0]!.name).toBe("Red Oak gap");
});
