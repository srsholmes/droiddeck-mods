import { expect, test } from "vitest";
import { live } from "./live.ts";

const status = { parts: { crest: "off", tasks: "ok", map: "waiting" } };

test("what a part said before it turned itself off is not shown", () => {
  expect(live(status, "crest", "old")).toBeUndefined();
  expect(live(status, "tasks", "now")).toBe("now");
  expect(live(status, "map", "now")).toBe("now");
  expect(live(undefined, "crest", "now")).toBe("now");
});
