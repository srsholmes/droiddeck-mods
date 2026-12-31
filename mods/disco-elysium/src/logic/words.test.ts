import { expect, test } from "vitest";
import { duration, gaveUp, money, ofThisSave, plain, shownNow, signed, timeOfDay, waitingWords, whyNot } from "./words.ts";

const hello = { exporter: "0.1.0", stage: 3, off: ["tasks: it kept failing", "sheet: modifiers"] };

test("clock, money and signs", () => {
  expect([0, 545, 1307].map(timeOfDay)).toEqual(["00:00", "09:05", "21:47"]);
  expect([0, 0.4, 45, 60, 135].map(duration)).toEqual(["0 min", "1 min", "45 min", "1 h", "2 h 15 min"]);
  expect([0, 40, 1240, -5].map(money)).toEqual(["0.00", "0.40", "12.40", "-0.05"]);
  expect([2, 0, -1].map(signed)).toEqual(["+2", "0", "−1"]);
});

test("each way of waiting has its own words", () => {
  expect(waitingWords(undefined, undefined, false).text).toBe("The game is starting.");
  expect(waitingWords({ ...hello, stage: 2 }, undefined, true).text).toContain("disco-elysium-companion.log");
  expect(waitingWords({ ...hello, brake: true }, undefined, false).title).toBe("Reading is switched off");
  expect(waitingWords(hello, { doing: "menu", save: 1 }, false).text).toBe("It opens here as soon as a save has loaded."); // true on the title screen and while a save loads
  expect(waitingWords(hello, { doing: "loading", save: 1 }, false).title).toBe("One moment");
});

test("only a topic that kept failing is given up", () => {
  expect(gaveUp(hello, "tasks")).toBe(true);
  expect(gaveUp(hello, "sheet")).toBe(false);
});

test("a part with nothing to show says why, once that is known", () => {
  expect(whyNot(hello, "tasks", { list: [] })?.title).toBe("Not read any more");
  expect(whyNot(hello, "sheet", undefined)?.title).toBe("Can't be read in this version");
  expect(whyNot(hello, "sheet", {})).toBeUndefined(); // one detail is missing, the rest is there
  expect(whyNot(hello, "clothes", undefined)).toBeUndefined(); // still to come
});

test("while the next area loads the last state stays; a new game or another save starts empty", () => {
  const before = { doing: "play", save: 1, day: 2 } as const;
  const loading = { doing: "loading", save: 1 } as const;
  expect(shownNow(loading, before, true)).toEqual({ now: before, loading: true });
  expect(shownNow(loading, before, false)).toEqual({ now: loading, loading: false }); // the game was started anew
  expect(shownNow({ ...loading, save: 2 }, before, true).loading).toBe(false);
  expect(shownNow({ doing: "menu", save: 1 }, before, true).loading).toBe(false);
  expect(shownNow(before, before, true)).toEqual({ now: before, loading: false });
});

test("the marks around a stressed word go", () => expect(plain("a *real* one, 2 * 3")).toBe("a real one, 2 * 3"));

test("nothing of another save", () => {
  const topic = { save: 1 };
  expect(ofThisSave(topic, { doing: "play", save: 1 })).toBe(topic);
  expect(ofThisSave(topic, { doing: "play", save: 2 })).toBeUndefined();
  expect(ofThisSave(topic, undefined)).toBeUndefined();
});
