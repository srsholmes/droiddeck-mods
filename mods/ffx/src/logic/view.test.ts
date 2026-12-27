import { expect, test } from "vitest";
import { firstView, nextView, openTab, type ViewEvent } from "./view.ts";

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
  expect(after({ type: "tap", tab: "link" }, field(1))).toBe("link");
});
