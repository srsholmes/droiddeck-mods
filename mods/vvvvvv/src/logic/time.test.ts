import { expect, test } from "vitest";
import { clock } from "./time.ts";

test("time as the game writes it", () => {
  expect([0, 62, 3599, 3723, 40_000].map(clock)).toEqual(["0:00", "1:02", "59:59", "1:02:03", "11:06:40"]);
});
