import { expect, test } from "vitest";
import type { Charms, Finds } from "../protocol.ts";
import { creatureIds, lineFor, newCharm, newPiece } from "./line.ts";

const charm = (id: number) => ({ id, cost: 1, name: `Charm ${id}`, text: "", pic: `charm:${id}`, broken: false });
const charms = (...ids: number[]): Charms => ({ load: 1, slots: 3, used: 0, over: false, equipped: [], owned: ids.map(charm) });
const finds = (shards: number, shardPieces: number, vessels = 0, vesselPieces = 0) =>
  ({ shards: Array.from({ length: shards }, String), shardPieces, vessels: Array.from({ length: vessels }, String), vesselPieces }) as Finds;
const isNew = (id: string) => Number(id) > 10;

test("one new charm is news, three at once are not", () => {
  expect(newCharm(charms(), charms(1, 11), isNew)).toMatchObject({ charm: { id: 11 } });
  expect(newCharm(charms(), charms(11, 12, 13), isNew)).toBeUndefined();
  expect(newCharm(charms(), charms(1), isNew)).toBeUndefined();
});

test("pieces, and what they make", () => {
  expect(lineFor(undefined, newPiece(finds(2, 2), finds(3, 3)), undefined, undefined)).toMatchObject({ name: "Mask shard", after: "3 of 4" });
  expect(lineFor(undefined, newPiece(finds(3, 3), finds(4, 0)), undefined, undefined)).toMatchObject({ name: "A new mask" });
  expect(lineFor(undefined, newPiece(finds(0, 0, 1, 1), finds(0, 0, 2, 2)), undefined, undefined)).toMatchObject({ name: "Vessel fragment", after: "2 of 3" });
  expect(newPiece(finds(3, 3), finds(3, 3))).toBeUndefined();
});

test("what the player does, then news, the shade, and tips last", () => {
  const news = { kind: "charm" as const, charm: charm(5) };
  const shade = { geo: 90, area: "The Test Caves", x: 1, y: 2 };
  expect(lineFor("Marked.", news, shade, "tip")).toMatchObject({ kind: "act", to: "undo" });
  expect(lineFor("Hold a finger on the map to leave a mark", news, shade, "tip")!.to).toBeUndefined();
  expect(lineFor(undefined, news, shade, "tip")).toMatchObject({ before: "New charm", name: "Charm 5", to: { tab: "charms", id: 5 } });
  expect(lineFor(undefined, undefined, shade, "tip")).toMatchObject({ name: "The Test Caves", geo: 90, to: "shade" });
  expect(lineFor(undefined, undefined, { geo: 0 }, "tip")).toMatchObject({ name: "Your shade waits", to: undefined });
  expect(lineFor(undefined, undefined, undefined, "tip")).toEqual({ kind: "tip", name: "tip" });
  expect(lineFor(undefined, undefined, undefined, undefined)).toBeUndefined();
});

test("a creature is new again with its note", () => {
  const c = { name: "", text: "", pic: "" };
  expect(
    creatureIds({
      has: true,
      list: [
        { id: "A", ...c },
        { id: "B", ...c, note: "x" },
      ],
    }),
  ).toEqual(["A", "B", "B:note"]);
});
