import { expect, test } from "vitest";
import { battleState, firstView, nextView, openTab, type ViewEvent } from "./view.ts";

const after = (...events: ViewEvent[]) => openTab(events.reduce(nextView, firstView));
const field = (room: number): ViewEvent => ({ type: "game", fighting: false, room });
const fight = (room: number): ViewEvent => ({ type: "game", fighting: true, room });

test("a battle opens at once and stays until the win has sunk in", () => {
  expect(after(field(1))).toBe("map");
  expect(after(field(1), fight(1))).toBe("battle");
  expect(after(field(1), fight(1), field(1))).toBe("battle");
  expect(after(field(1), fight(1), field(1), { type: "won" })).toBe("map");
  expect(after(field(1), fight(1), field(1), fight(1), { type: "won" })).toBe("battle");
});

test("a tapped tab holds until the next battle or area", () => {
  const tap: ViewEvent = { type: "tap", tab: "settings" };
  expect(after(field(1), tap, field(1))).toBe("settings");
  expect(after(field(1), tap, field(2))).toBe("map");
  expect(after(field(1), tap, fight(1))).toBe("battle");
  expect(after(field(1), fight(1), { type: "tap", tab: "map" }, field(1), { type: "won" })).toBe("map");
  expect(after({ type: "tap", tab: "setup" }, field(1))).toBe("setup");
});

test("a battle that can't be read is neither live nor over", () => {
  expect(battleState("battle", true, "ok")).toBe("live");
  expect(battleState("battle", false, "failed")).toBe("unreadable");
  expect(battleState("battle", true, "failed")).toBe("unreadable");
  expect(battleState("battle", false, "waiting")).toBe("none");
  expect(battleState("field", false, "failed")).toBe("none");
});

test("a battle message left behind by a game over is no battle", () => {
  expect(battleState("title", true, "ok")).toBe("none");
  expect(battleState("field", true, "ok")).toBe("none");
});
