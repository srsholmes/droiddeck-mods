import { expect, test } from "vitest";
import { gaveUp, pauseWord, plain, quarters, time, waitingWords } from "./words.ts";

test("the game's marks are not shown", () => {
  expect(plain("Hold [SpiritFlame] to use the #Big\nFlame#")).toBe("Hold Spirit Flame to use the Big Flame");
  expect(plain("#  #")).toBeUndefined();
  expect(plain(undefined)).toBeUndefined();
});

test("life in quarters", () => expect([0, 1, 4, 11, 14].map(quarters)).toEqual(["0", "¼", "1", "2¾", "3½"]));
test("time", () => expect([5, 60, 754].map(time)).toEqual(["0:05", "1:00", "12:34"]));

test("says what it waits for", () => {
  expect(waitingWords(undefined, false).text).toBe("The game is starting.");
  expect(waitingWords(undefined, true).text).toContain("companion.log");
  expect(waitingWords({ doing: "title" }, true).title).toBe("Ready");
  expect(waitingWords({ doing: "play" }, false).title).toBe("Where are we?");
});

test("a word over the old map", () => {
  expect(pauseWord({ doing: "play", area: "a" })).toBeUndefined();
  expect(pauseWord({ doing: "play" })).toBe("Ori has left this map");
  expect(pauseWord({ doing: "loading" })).toBe("Loading");
});

test("a part that gave up", () => {
  expect(gaveUp({ stage: "playing", off: ["icons"] }, "icons")).toBe(true);
  expect(gaveUp(undefined, "icons")).toBe(false);
});
