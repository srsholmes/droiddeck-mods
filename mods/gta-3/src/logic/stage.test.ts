import { expect, test } from "vitest";
import { waiting } from "./stage.ts";

test("every stage says what is going on, and only playing shows the map", () => {
  expect(waiting("waiting", undefined, false)).toMatchObject({ title: "Start GTA III", done: 0 });
  expect(waiting("port_busy", undefined, false)?.trouble).toBe(true);
  expect(waiting("connected", undefined, false)?.done).toBe(1);
  expect(waiting("connected", { at: "launcher" }, false)?.done).toBe(1);
  expect(waiting("connected", { at: "starting" }, false)?.done).toBe(2);
  expect(waiting("connected", { at: "menu" }, false)?.done).toBe(2);
  expect(waiting("connected", { at: "playing" }, false)).toBeDefined();
  expect(waiting("stale", { at: "playing" }, true)).toBeUndefined();
});
test("when reading stops it says why, and that the game is fine", () => {
  expect(waiting("connected", { at: "stopped", why: "too slow" }, true)).toMatchObject({ text: "Too slow. The game carries on.", trouble: true });
  expect(waiting("connected", { at: "unsupported" }, false)?.trouble).toBe(true);
});
