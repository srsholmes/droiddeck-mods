import { expect, test } from "vitest";
import type { Status } from "../protocol.ts";
import { live } from "./live.ts";

const status: Status = { stage: "playing", parts: { charms: "off", finds: "ok", map: "waiting" }, slowestMs: 1 };

test("what a part said before it turned itself off is not shown", () => {
  expect(live(status, "charms", "old")).toBeUndefined();
  expect(live(status, "finds", "now")).toBe("now");
  expect(live(status, "map", "now")).toBe("now");
  expect(live(undefined, "charms", "now")).toBe("now");
});
