import { expect, test } from "vitest";
import type { Member } from "../protocol.ts";
import { finished, learning } from "./abilities.ts";

const a = (name: string, ap: number, max: number, known = false) => ({ name, ap, max, known });
const freya: Member = {
  id: 4,
  name: "Freya",
  face: "face05",
  level: 12,
  learns: true,
  spares: [],
  gear: [
    { name: "Javelin", icon: "05_00", slot: 0, teaches: [a("Dragon Killer", 62, 70)] },
    { name: "Bronze Helm", icon: "16_09", slot: 1, teaches: [a("Bug Killer", 10, 25), a("Dragon Killer", 62, 70)] },
    { name: "Linen Cuirass", icon: "19_08", slot: 3, teaches: [a("Cover", 30, 30, true)] },
    { name: "Ring", icon: "23_01", slot: 4, teaches: [] },
  ],
};

test("closest ability first, each once", () => {
  expect(learning(freya).map((l) => [l.ability?.name, l.left])).toEqual([
    ["Dragon Killer", 8],
    ["Bug Killer", 15],
  ]);
});

test("a piece is safe to swap when it has nothing left to teach", () => {
  expect(finished(freya).map((l) => l.item.name)).toEqual(["Linen Cuirass", "Ring"]);
});
