import { expect, test } from "vitest";
import { parseLine } from "@mods/kit";
import { protocol } from "../protocol.ts";
import type { Entry, Log } from "../protocol.ts";
import { cardsOn, connected, looseEnds, newest } from "./log.ts";

const card = (id: string, more: Partial<Entry> = {}): Entry => ({
  id,
  name: id,
  state: "visited",
  x: 0,
  y: 0,
  size: 1,
  color: "#fff",
  unread: false,
  more: false,
  facts: ["One.", "Two."],
  ...more,
});

test("the newest card is the one the last discovery changed", () => {
  expect(newest([card("a", { order: 3 }), card("b", { order: 9 }), card("c")])?.id).toBe("b");
  expect(newest([])).toBeUndefined();
});

test("loose ends: heard of but never visited, and marked by the game; newest first; nothing finished", () => {
  const ends = looseEnds([card("done", { order: 9 }), card("star", { more: true, order: 1 }), card("rumour", { state: "heard", order: 5 })], "Mehr hier.");
  expect(ends.map((e) => [e.entry.id, e.why, e.line])).toEqual([
    ["rumour", "heard", "Two."],
    ["star", "more", "Mehr hier."],
  ]);
  expect(looseEnds([card("quiet", { state: "heard", facts: [] })])[0]!.line).toContain("heard");
});

test("neighbours on both ends of an arrow, each once", () => {
  const log: Log = {
    entries: [card("a"), card("b"), card("c"), card("d")],
    links: [
      { from: "a", to: "b", facts: [] },
      { from: "b", to: "a", facts: [] },
      { from: "c", to: "a", facts: [] },
    ],
    bodies: [],
  };
  expect(connected(log, "a").map((e) => e.id)).toEqual(["b", "c"]);
});

test("a planet's cards, small ones after the one they hang under, none lost", () => {
  const all = [
    card("small", { body: "p", parent: "big" }),
    card("far", { body: "q" }),
    card("big", { body: "p" }),
    card("lost", { body: "p", parent: "elsewhere" }),
    card("tiny", { body: "p", parent: "small" }),
  ];
  expect(cardsOn(all, "p").map((e) => e.id)).toEqual(["big", "small", "tiny", "lost"]);
});

test("the game's marks for colour do not reach the page", () => {
  const facts = ["A <color=orange>strange</color> signal, x < 5 > y."];
  const sent = { t: "log", v: protocol.version, session: "a", seq: 1, entries: [], bodies: [], moreText: "<color=orange>There's more.</color>" };
  const read = parseLine(protocol, JSON.stringify({ ...sent, links: [{ from: "a", to: "b", facts }] }));
  expect(read.ok && read.data).toMatchObject({ moreText: "There's more.", links: [{ facts: ["A strange signal, x < 5 > y."] }] });
});
