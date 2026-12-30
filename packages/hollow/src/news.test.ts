import { expect, test } from "vitest";
import { Watcher } from "./news.ts";

interface State {
  load?: number;
  ids: string[];
}
const at = (load: number | undefined, ...ids: string[]): State => ({ load, ids });
const watcher = () =>
  new Watcher<State, string>(
    (s) => s.ids,
    (_, now, isNew) => now.ids.filter(isNew).join() || undefined,
  );

test("the first message is only the starting point", () => {
  const w = watcher();
  expect(w.next(at(1, "a"), true)).toBeUndefined();
  expect(w.next(at(1, "a", "b"), true)).toBe("b");
});

test("the same object twice is no change", () => {
  const w = watcher();
  const state = at(1, "a");
  w.next(at(1), true);
  expect(w.next(state, true)).toBe("a");
  expect(w.next(state, true)).toBeUndefined();
});

test("another save, or the same one opened again, starts silently", () => {
  const w = watcher();
  w.next(at(1, "a"), true);
  expect(w.next(at(2, "a", "b"), true)).toBeUndefined();
  expect(w.next(at(2, "a", "b", "c"), true)).toBe("c");
});

test("what changed while the link was down stays silent, also when the page still holds the old state for a moment", () => {
  const w = watcher();
  const before = at(1, "a");
  w.next(before, true);
  w.next(before, false);
  expect(w.next(before, true)).toBeUndefined();
  expect(w.next(at(1, "a", "b"), true)).toBeUndefined();
  expect(w.next(at(1, "a", "b", "c"), true)).toBe("c");
});

test("gone and back, as at the title screen or when a part is off", () => {
  const w = watcher();
  w.next(at(1, "a"), true);
  w.next(undefined, true);
  expect(w.next(at(1, "a", "b"), true)).toBeUndefined();
});

test("hidden by the game and given back is not new", () => {
  const w = watcher();
  w.next(at(1, "a", "b"), true);
  expect(w.next(at(1), true)).toBeUndefined();
  expect(w.next(at(1, "a", "b"), true)).toBeUndefined();
});

test("a mod that does not say which save it is never makes news", () => {
  const w = watcher();
  w.next(at(undefined, "a"), true);
  expect(w.next(at(undefined, "a", "b"), true)).toBeUndefined();
});
