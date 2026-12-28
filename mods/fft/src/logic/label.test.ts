import { expect, test } from "vitest";
import { called, placeName, statusWords, unitName, wears } from "./label.ts";
import { unit } from "./unit.fake.ts";

const names = { jobs: { "76": "Ritter" }, people: { "300": "Alicia" }, items: { "19": "Mythril Knife" } };

test("names from the game win, then the job, then its number", () => {
  expect(called({ who: 0x81, name: 300, job: 0x4c }, names)).toBe("Alicia");
  expect(called({ who: 0x81, name: 301, job: 0x4c }, names)).toBe("Ritter");
  expect(called({ who: 0x81, job: 0x4c })).toBe("Knight");
  expect(called({ who: 1, job: 3 })).toBe("Ramza");
  expect(called({ who: 0x1e, job: 0x1e })).toBe("Agrias");
  expect(called({ who: 0x82, job: 0x60 })).toBe("Monster");
  expect(called({ who: 60, job: 40 })).toBe("Job 40");
});
test("an enemy soldier goes by the job, a person of the story by name", () => {
  expect(unitName(unit({ who: 0x80, name: 300, job: 0x4c }), names)).toBe("Ritter");
  expect(unitName(unit({ who: 30, name: 300, job: 0x4c }), names)).toBe("Alicia");
});
test("only what has a name is listed", () => {
  expect(wears(unit({ wears: [19, 20] }), names)).toBe("Mythril Knife");
  expect(wears(unit({ wears: [19] }))).toBeUndefined();
  expect(statusWords(["charging", "poison"])).toEqual(["Poison"]);
});
test("the first place on the tree is the character's own job, Squire only for soldiers", () => {
  const own = { jobs: { "30": "Holy Knight" } };
  expect([placeName({ who: 30 }, 0, own), placeName({ who: 30 }, 0), placeName({ who: 0x80 }, 0, own)]).toEqual(["Holy Knight", "Own job", "Squire"]);
  expect(placeName({ who: 30 }, 2, own)).toBe("Knight");
});
