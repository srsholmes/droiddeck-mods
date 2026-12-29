import { expect, test } from "vitest";
import { isStep, readVariants } from "./fixtures.ts";

test("preview steps are told apart from messages", () => {
  expect(isStep('{"wait":500}')).toBe(true);
  expect(isStep('{"tap":"Map"}')).toBe(true);
  expect(isStep('{"tap":true}')).toBe(false);
  expect(isStep('{"t":"run","v":1,"session":"a","seq":1}')).toBe(false);
  expect(isStep("not json")).toBe(false);
});

test("a variant names what the player chose and the fixtures to look at", () => {
  const top = { store: { "a.places": { health: "top" } }, fixtures: ["boss"] };
  expect(readVariants({ "no-health": top }, ["boss", "shop"])).toEqual({ variants: [{ name: "no-health", ...top }], problems: [] });
  const wrong = readVariants({ x: { store: {}, fixtures: ["gone"] }, y: { store: top.store } }, ["boss"]);
  expect(wrong.problems).toHaveLength(3);
  expect(wrong.variants.flatMap((v) => v.fixtures)).toEqual([]);
});
