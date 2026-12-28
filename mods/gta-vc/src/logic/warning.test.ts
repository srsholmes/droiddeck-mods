import { expect, test } from "vitest";
import { warning as say } from "./warning.ts";

const at = { x: 0, y: 0, z: 0 };
const warning = (player: Parameters<typeof say>[0], status: Parameters<typeof say>[1]) => say(player, status, true);
test("a burning car comes first", () => {
  expect(warning({ ...at, vehicle: { health: 249 } }, { health: 5, wanted: 3 })).toBe("Get out, it burns!");
  expect(warning({ ...at, vehicle: { health: 250 } }, { health: 100 })).toBeUndefined();
  expect(warning({ ...at, vehicle: {} }, {})).toBeUndefined();
});
test("low health only matters while someone is after you", () => {
  expect(warning(at, { health: 20, wanted: 1 })).toBe("Nearly dead: hide");
  expect(warning(at, { health: 20, wanted: 0 })).toBeUndefined();
  expect(warning(at, { health: 20, armour: 60, wanted: 4 })).toBeUndefined();
  expect(warning(undefined, undefined)).toBeUndefined();
});
test("without hints it says what is, not what to do", () => {
  expect(say({ ...at, vehicle: { health: 249 } }, {}, false)).toBe("It is on fire");
  expect(say(at, { health: 20, wanted: 1 }, false)).toBe("Nearly dead");
});
