import { expect, test } from "vitest";
import { parsePlaces, placeName, reached, visit } from "./places.ts";

const mill = { id: 200, name: "Old Mill", moment: 100 };
const tower = { id: 201, name: "Tower", moment: 300 };

test("a new game or an older save forgets places from later in the story", () => {
  const all = visit(visit([], mill), tower);
  expect(reached(all, 300)).toBe(all);
  expect(reached(all, 150)).toEqual([mill]);
  expect(reached(all, 0)).toEqual([]);
});

test("puts a space after a comma, also in names kept by an older version", () => {
  expect(["2F,Store", "Sector 7, Slums", "Platform"].map(placeName)).toEqual(["2F, Store", "Sector 7, Slums", "Platform"]);
  expect(parsePlaces('[{"id":1,"name":"2F,Store","moment":5}]')).toEqual([{ id: 1, name: "2F, Store", moment: 5 }]);
});

test("a second visit changes nothing, and a new name keeps the first time", () => {
  const once = visit([], mill);
  expect(visit(once, { ...mill, moment: 500 })).toBe(once);
  expect(visit(once, { id: 200, name: "Burnt Mill", moment: 500 })).toEqual([{ id: 200, name: "Burnt Mill", moment: 100 }]);
});

test("reads back what it kept, and nothing from the old list or from rubbish", () => {
  expect(parsePlaces(JSON.stringify([mill]))).toEqual([mill]);
  for (const text of [null, "", "{", "null", '[[200,"Old Mill"]]', "[null]"]) expect(parsePlaces(text)).toEqual([]);
});
