import { expect, test } from "vitest";
import { isIdle, itemOf, tell } from "./gambits.ts";

const map = <T>(...e: [number, T][]) => new Map(e);
const names = { things: map([1, "Tonic"]), actions: map([0x53, "Strong Tonic"], [7, "Quicken"]), conditions: map([0x6001, "Ally: any"]), licences: map(), people: map(), statuses: map(), elements: map() } as never; // prettier-ignore
const line = (act: number, when = 0x6001, on = true) => ({
  slot: 0,
  on,
  when,
  act,
});

test("which actions use up an item", () => {
  expect([0x51, 0x52, 0x6e, 0x6f, 0x7b, 0x7c, 0x91, 0x92, 0x96].map(itemOf)).toEqual([undefined, 0, 28, undefined, undefined, 42, 63, undefined, undefined]);
});
test("a line in words, with what is left of its item", () => {
  expect(tell(line(0x53), names, [4, 0])).toEqual({
    slot: 0,
    on: true,
    when: "Ally: any",
    act: "Strong Tonic",
    left: 0,
  });
  expect(tell(line(7), names, [4, 0]).left).toBeUndefined();
  expect(tell(line(0xffff, 0xffff), names, []).when).toBe("No target");
});
test("what has no name is called so", () => {
  expect([0x96, 0x53, 7].map((a) => tell(line(a), undefined, undefined).act)).toEqual(["Attack", "An item", "An action"]);
  expect(tell(line(7), undefined, undefined).when).toBe("A target");
});
test("a line without its item does nothing; one that is off, or not counted, is not called out", () => {
  expect(isIdle(tell(line(0x53), names, [4, 0]))).toBe(true);
  expect(isIdle(tell(line(0x53, 0x6001, false), names, [4, 0]))).toBe(false);
  expect(isIdle(tell(line(0x53), names, undefined))).toBe(false);
});
