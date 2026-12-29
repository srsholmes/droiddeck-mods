import { expect, test } from "vitest";
import { hint } from "./steps.ts";

test("does not wait for a game that cannot be read", () => {
  expect(hint(2)).toBe("The game is starting.");
  expect(hint(2, { stopped: true })).toContain("could not read the game");
  expect(hint(4, { stopped: true })).toContain("stopped reading");
});
