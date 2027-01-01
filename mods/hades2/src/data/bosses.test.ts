import { expect, test } from "vitest";
import { bosses } from "./bosses.ts";

// Read from AIEndHealthThreshold in the game's EnemyData_*.lua, first health bar, without the harder versions of the bosses.
// Those keep their marks in EMStageDataOverrides: Cerberus then changes at 65% instead of 50%, not as well as.
test("the marks before a fight are those of the normal fight", () => {
  const marks = Object.fromEntries(bosses.map((b) => [b.name, b.marks.map((m) => Math.round(m * 100))]));
  expect(marks).toEqual({
    Hecate: [66, 33],
    Scylla: [50],
    Cerberus: [50],
    Chronos: [75, 50, 25],
    Polyphemus: [66, 33],
    Eris: [68, 36, 5],
    Prometheus: [66, 33],
    Typhon: [81, 62, 38],
  });
});
