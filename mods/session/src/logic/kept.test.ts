import { expect, test } from "vitest";
import { bookWith, isPartly, KEPT_MOST, readBook, readSeen, readShelf, ROOM, seenIn, shelve, withWords, type Shelf } from "./kept.ts";

test("the level one is in comes first, and what is too much goes from the end", () => {
  const shelf: Shelf = [{ level: "A", name: "Aa", size: ROOM * 0.5 }, { level: "B", size: ROOM * 0.3 }, { level: "C", size: ROOM * 0.1 }]; // prettier-ignore
  expect(shelve(shelf, { level: "C" }).shelf.map((s) => s.level)).toEqual(["C", "A", "B"]);
  expect(shelve(shelf, { level: "A" }).shelf[0]).toEqual({ level: "A", name: "Aa", size: ROOM * 0.5 });
  const { shelf: next, gone } = shelve(shelf, { level: "D", size: ROOM * 0.4 });
  expect([next.map((s) => s.level), gone]).toEqual([["D", "A"], ["B", "C"]]); // prettier-ignore
  expect(shelve(shelf, { level: "E", size: ROOM * 2 }).shelf.map((s) => s.level)).toEqual(["E"]); // the one he is in stays
});
test("not more levels than can be looked through", () => {
  const shelf = Array.from({ length: KEPT_MOST }, (_, i) => ({ level: `L${i}`, size: 1 }));
  expect(shelve(shelf, { level: "new", size: 1 }).gone).toEqual([`L${KEPT_MOST - 1}`]);
});

const shapes = { level: "A", boxes: [1], green: [2] };
const things = { level: "A", list: [{ kind: "shop" as const, points: [0, 0, 0] }] };
test("what was read once stands until both are read again", () => {
  const before = { boxes: [9], green: [9], things: [] };
  expect(seenIn({ ...shapes, boxes: [], green: [], state: "reading" }, { ...things, list: [], state: "reading" }, before)).toBe(before);
  expect(seenIn({ ...shapes, state: "done" }, { ...things, state: "off" }, before)).toEqual({ boxes: [1], green: [2], things: [] });
  expect(seenIn({ ...shapes, state: "done" }, { ...things, state: "done" }, undefined)).toEqual({ boxes: [1], green: [2], things: things.list });
});

test("the book keeps the last that was said, and is the same when nothing is new", () => {
  const none = { tricks: undefined, done: undefined, tasks: undefined, levels: undefined };
  const book = bookWith({}, { ...none, done: { state: "done", list: ["a"] }, levels: { list: [{ level: "A", name: "Aa" }] } });
  expect(book).toMatchObject({ done: ["a"], names: { A: "Aa" } });
  expect(bookWith(book, none)).toBe(book);
  expect(bookWith(book, { ...none, done: { state: "reading", list: [] } })).toBe(book);
  expect(bookWith(book, { ...none, levels: { list: [{ level: "B", name: "Bb" }] } }).names).toEqual({ A: "Aa", B: "Bb" });
});

test("steps of last time are said to be that", () => {
  const was = [{ id: "a", steps: [{ done: true, text: "Go" }] }];
  expect([isPartly([{ id: "a", steps: [] }], was), isPartly([{ id: "a", steps: [{ done: false }] }], was), isPartly([{ id: "b", steps: [] }], was)]).toEqual([true, false, false]); // prettier-ignore
});

test("what is broken in the storage is as if it were not there", () => {
  expect([readSeen({ boxes: ["x"] }), readSeen(null), readShelf("x"), readBook(4)]).toEqual([undefined, undefined, undefined, undefined]);
  expect(readShelf([{ level: "None", size: 0 }, { level: "A", size: 1 }, { level: 3 }])).toEqual([{ level: "A", size: 1 }]);
  expect(readBook({ done: ["a"], tricks: "broken" })).toMatchObject({ done: ["a"], tricks: undefined });
});

test("what is not all of a level never takes the place of more", () => {
  const eight = (n: number) => Array.from({ length: n * 8 }, () => 1);
  const part = (n: number, state: "reading" | "done" = "reading") => {
    return { level: "A", state, boxes: eight(n), green: [], ...(state === "done" && { more: true }) };
  };
  const whole = { boxes: eight(5), green: [], things: [] };
  expect(seenIn(part(3), undefined, whole)).toBe(whole);
  expect(seenIn(part(9), undefined, whole)).toBe(whole); // what is whole stays until something whole comes
  expect(seenIn(part(3, "done"), undefined, whole)).toBe(whole);
  const first = seenIn(part(3), undefined, undefined)!;
  expect([first.boxes.length, first.part]).toEqual([24, { shapes: true, things: undefined }]);
  expect(seenIn(part(2), undefined, first)).toBe(first);
  expect(seenIn(part(4), undefined, first)!.boxes).toHaveLength(32);
  const all = seenIn({ ...part(2), state: "done" }, { ...things, state: "done" }, first)!;
  expect([all.boxes.length, all.part]).toEqual([16, undefined]);
  expect(readSeen(JSON.parse(JSON.stringify(first)))?.part?.shapes).toBe(true);
});

test("words that are not read yet are those of last time", () => {
  const none = { tricks: undefined, done: undefined, tasks: undefined, levels: undefined };
  const before = [{ id: "a", title: "Paint the Kerb", steps: [{ done: false, text: "Slide it" }] }, { id: "gone", title: "Old", steps: [] }]; // prettier-ignore
  const now = [{ id: "a", tracked: true, steps: [{ done: true }] }, { id: "new", steps: [] }]; // prettier-ignore
  expect(withWords(now, before)).toEqual([
    { id: "a", title: "Paint the Kerb", tracked: true, steps: [{ done: true, text: "Slide it" }] },
    { id: "new", steps: [] },
  ]);
  expect(withWords([{ id: "a", steps: [] }], before)[0]!.steps).toEqual(before[0]!.steps);
  // and a list without words does not wipe those that are kept
  const book = bookWith({ tasks: before, tricks: [{ id: "t", title: "Ann - Ollie" }] }, { ...none, tasks: { state: "done", list: [{ id: "a", steps: [] }] }, tricks: { state: "done", list: [{ id: "t", level: "A" }] } }); // prettier-ignore
  expect([book.tasks![0]!.title, book.tricks]).toEqual(["Paint the Kerb", [{ id: "t", title: "Ann - Ollie", level: "A" }]]);
  expect(bookWith(book, { ...none, tasks: { state: "done", list: [{ id: "a", steps: [] }] }, tricks: { state: "done", list: [{ id: "t", level: "A" }] } })).toBe(book); // prettier-ignore
});
