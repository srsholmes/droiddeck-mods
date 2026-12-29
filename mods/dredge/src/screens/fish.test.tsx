// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, test } from "vitest";
import type { Fish } from "../protocol.ts";
import { change } from "../settings.ts";
import { FishScreen } from "./fish.tsx";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
const list: Fish[] = readFileSync(join(import.meta.dirname, "../../fixtures/fish-page.jsonl"), "utf8")
  .trim()
  .split("\n")
  .map((l) => JSON.parse(l))
  .find((l) => l.t === "fish").list;

function page() {
  const at = document.createElement("div");
  act(() => createRoot(at).render(<FishScreen list={list} />));
  return at;
}
const filter = (at: HTMLElement) => [...at.querySelectorAll("button")].find((b) => b.textContent === "These waters");
afterEach(() => act(() => change({ hints: false })));

test("the made-up book has fish of these waters and others", () => {
  expect(list.some((f) => f.here)).toBe(true);
  expect(list.some((f) => !f.here)).toBe(true);
});

test("at first nothing tells which fish live where the boat is", () => {
  const at = page();
  expect(filter(at)).toBeUndefined();
  expect(at.querySelectorAll("li")).toHaveLength(list.length);
});

test("hints pick out the caught fish of these waters, and turning them off brings all back", () => {
  const at = page();
  act(() => change({ hints: true }));
  act(() => filter(at)!.click());
  expect(at.querySelectorAll("li")).toHaveLength(list.filter((f) => f.here).length);
  act(() => change({ hints: false }));
  expect(filter(at)).toBeUndefined();
  expect(at.querySelectorAll("li")).toHaveLength(list.length);
});
