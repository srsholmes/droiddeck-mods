import { expect, test } from "vitest";
import { clock, pauseWord, waitingWords } from "./words.ts";

const hello = (stage: 1 | 2 | 3 | 4) => ({ exporter: "0.1.0", stage, off: [] });

test("each step of the start has its own words", () => {
  expect(waitingWords("port_busy", undefined, undefined, false)?.title).toMatch(/in the way/);
  expect(waitingWords("waiting", undefined, undefined, false)?.text).toMatch(/Start the game/);
  expect(waitingWords("waiting", undefined, undefined, true)?.text).toMatch(/companion\.log/);
  expect(waitingWords("connected", hello(1), undefined, false)?.text).toMatch(/starting/);
  expect(waitingWords("connected", { ...hello(1), brake: true }, undefined, false)?.text).toMatch(/Empty/);
  expect(waitingWords("connected", hello(3), { doing: "menu" }, false)?.text).toMatch(/Load a save/);
  expect(waitingWords("connected", hello(4), { doing: "play" }, false)?.title).toMatch(/Where/);
  expect(waitingWords("connected", hello(4), { doing: "play", area: 1 }, false)).toBeUndefined();
});

test("clock", () => expect([clock(6), clock(65), clock(600)]).toEqual(["0:06", "1:05", "10:00"]));
test("only a pause has a word", () => expect([pauseWord("play"), pauseWord("scene")]).toEqual([undefined, "Cut scene"]));
