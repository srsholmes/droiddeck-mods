import { expect, test } from "vitest";
import { firstView, nextView } from "./view.ts";

const started = nextView(firstView, { type: "game", fighting: true });
test("a battle opens Battle, its end opens Party", () => {
  expect(started.tab).toBe("battle");
  expect(nextView(started, { type: "game", fighting: false }).tab).toBe("party");
});
test("a tapped tab stays through the battle and its end, until the next one", () => {
  const setup = nextView(started, { type: "tap", tab: "setup" });
  expect(nextView(setup, { type: "game", fighting: true })).toBe(setup);
  const after = nextView(setup, { type: "game", fighting: false });
  expect(after.tab).toBe("setup");
  expect(nextView(after, { type: "game", fighting: true }).tab).toBe("battle");
});
