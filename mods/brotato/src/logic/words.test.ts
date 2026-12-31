import { expect, test } from "vitest";
import { lines } from "./words.ts";

test("colours, pictures and lines", () => {
  expect(lines("[color=#00ff00]+3[/color] Crust\n[color=#ff0000]-1[/color] ([img=20x20]res://items/stats/dodge.png[/img])")).toEqual([
    [
      { text: "+3", tone: "good" },
      { text: " Crust", tone: undefined },
    ],
    [{ text: "-1", tone: "bad" }, { text: " (", tone: undefined }, { picture: "items/stats/dodge.png" }, { text: ")", tone: undefined }],
  ]);
});

test("colours in colours, across lines, with an alpha, and names of colours", () => {
  expect(lines("[color=#555555]a[color=#00ff00ff]b\nc[/color]d[/color][color=white]e[/color]")).toEqual([
    [
      { text: "a", tone: "quiet" },
      { text: "b", tone: "good" },
    ],
    [
      { text: "c", tone: "good" },
      { text: "d", tone: "quiet" },
      { text: "e", tone: undefined },
    ],
  ]);
});

test("other marks go, brackets stay, and a mark without its end does no harm", () => {
  const plain = (marked: string) => lines(marked).map((line) => line.map((p) => ("text" in p ? p.text : "")).join(""));
  expect(plain("[right]a[/right] [1] [x\n\n[b]b[/b][/color][color=#00ff00]c")).toEqual(["a [1] [x", "bc"]);
  expect(lines("")).toEqual([]);
});
