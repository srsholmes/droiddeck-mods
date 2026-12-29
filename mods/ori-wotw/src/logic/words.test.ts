import { expect, test } from "vitest";
import { gaveUp, pauseWord, waitingWords } from "./words.ts";

const hello = (stage: 1 | 2 | 3 | 4) => ({ exporter: "0.1.0", stage, off: [] as string[] });

test("each step of the start has its own words", () => {
  expect(waitingWords(undefined, undefined, false).text).toMatch(/starting/);
  expect(waitingWords(hello(1), undefined, false).text).toMatch(/starting/);
  expect(waitingWords(hello(1), undefined, true).text).toMatch(/companion\.log/);
  expect(waitingWords({ ...hello(1), brake: true }, undefined, false).text).toMatch(/Empty/);
  expect(waitingWords(hello(3), { doing: "menu" }, true).text).toMatch(/Load a save/);
  expect(waitingWords(hello(3), { doing: "loading" }, false).title).toMatch(/moment/);
  expect(waitingWords(hello(4), { doing: "play" }, false).title).toMatch(/Where/);
});

test("the map is marked as old whenever Ori is not on it", () => {
  expect(pauseWord({ doing: "play", area: 1 })).toBeUndefined();
  expect(pauseWord({ doing: "scene" })).toBe("Cut scene");
  expect(pauseWord({ doing: "play" })).toBe("Ori has left this map");
});

test("a topic that kept failing is not believed any more; one missing name costs only that", () => {
  const now = { ...hello(4), off: ["icons: it kept failing", "ori: m_ore"] };
  expect([gaveUp(now, "icons"), gaveUp(now, "ori"), gaveUp(undefined, "ori")]).toEqual([true, false, false]);
});
