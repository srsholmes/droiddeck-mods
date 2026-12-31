import { expect, test } from "vitest";
import type { Player } from "../protocol.ts";
import { hearts, nearDeath } from "./hearts.ts";

const p = (more: Partial<Player>): Player => ({ who: "lamb", red: 6, redMax: 6, cards: [], ...more });
const said = (player: Player) => hearts(player).map((h) => `${h.kind}${h.halves}${h.small ? "s" : ""}`);

test("whole, half and empty hearts, and a maximum with half a heart", () => {
  expect(said(p({ red: 3, redMax: 6 }))).toEqual(["red2", "red1", "red0"]);
  expect(said(p({ red: 5, redMax: 5 }))).toEqual(["red2", "red2", "red1s"]);
});

test("extra hearts follow, spirit ones keep their empty places", () => {
  expect(said(p({ red: 2, redMax: 2, spirit: 1, spiritMax: 4, blue: 3, black: 2 }))).toEqual(["red2", "spirit1", "spirit0", "blue2", "blue1s", "black2"]);
});

test("more than the maximum never hides a heart", () => {
  expect(said(p({ red: 4, redMax: 2 }))).toEqual(["red2", "red2"]);
});

test("near death counts all hearts", () => {
  expect(nearDeath(p({ red: 2 }))).toBe(true);
  expect(nearDeath(p({ red: 1, blue: 2 }))).toBe(false);
});
