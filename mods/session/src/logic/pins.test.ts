import { expect, test } from "vitest";
import { addPin, namePin, PINS_MOST, readPins, removePin, type Pin } from "./pins.ts";

test("a pin gets the lowest free number, a name, and goes again", () => {
  let pins: readonly Pin[] = addPin(addPin([], [1.234, 2, 0]), [5, 5, 0]);
  expect(pins.map((p) => [p.id, p.name, p.at[0]])).toEqual([[1, "Spot 1", 1.2], [2, "Spot 2", 5]]); // prettier-ignore
  pins = removePin(namePin(pins, 2, "Ledge"), 1);
  expect(pins.map((p) => p.name)).toEqual(["Ledge"]);
  expect(addPin(pins, [0, 0, 0]).at(-1)).toMatchObject({ id: 3, name: "Spot 1" });
});
test("not more than there is room for", () => {
  const full = Array.from({ length: PINS_MOST }, (_, id): Pin => ({ id, at: [0, 0, 0], name: "x" }));
  expect(addPin(full, [1, 1, 1])).toBe(full);
});
test("what is broken in the storage is left out, the rest stays", () => {
  const good = { id: 1, at: [1, 2, 3], name: "Rail" };
  expect(readPins({ A: [good, { id: "x" }, null], B: "no", C: [] })).toEqual({ A: [good] });
  expect([readPins(null), readPins([good]), readPins("x")]).toEqual([undefined, undefined, undefined]);
});
