// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { act, type ReactElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, test } from "vitest";
import type { Charms, Finds, MapState } from "../protocol.ts";
import { change } from "../settings.ts";
import { CharmsScreen } from "./charms.tsx";
import { FindsScreen } from "./finds.tsx";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const lines = readFileSync(join(import.meta.dirname, "../../fixtures/late-game-found.jsonl"), "utf8")
  .split("\n")
  .filter(Boolean)
  .map((line) => JSON.parse(line));
const topic = <T,>(t: string): T => lines.find((l) => l.t === t);
const words = (page: ReactElement) => {
  const at = document.createElement("div");
  const root = createRoot(at);
  act(() => root.render(page));
  const html = at.innerHTML;
  act(() => root.unmount());
  return html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");
};
const found = (finds: Finds) => words(<FindsScreen finds={finds} map={topic<MapState>("map")} zone="DEEPNEST" />);
const LEFT = /%|complete| of \d|more in places|dots on the map|From people .*(sells|buy)|Nothing left/i;

afterEach(() => change({ hints: false }));

test("by default the page tells only what was found", () => {
  const finds = topic<Finds>("finds");
  const page = found(finds);
  expect(page).toContain(`${finds.grubs.length} Grubs`);
  expect(page).not.toMatch(LEFT);
  const nothing = found({ ...finds, percent: 0, groups: [], grubs: [], shards: [], vessels: [] });
  expect(nothing).toContain("Nothing yet.");
  expect(nothing).not.toMatch(/grub|shard|fragment|Deepnest/i); // no area counts, no kinds the player has not met
});

test("with hints on it tells totals, completion and what is left", () => {
  change({ hints: true });
  const page = found(topic<Finds>("finds"));
  expect(page).toMatch(/80 % complete/);
  expect(page).toMatch(/ of 46 Grubs/);
  expect(page).toContain("From people");
});

test("overcharming is told only with hints on", () => {
  const charm = (id: number, cost: number) => ({ id, cost, name: `c${id}`, text: "", pic: "", broken: false });
  const charms: Charms = { slots: 3, used: 2, over: false, equipped: [], owned: [charm(3, 3)] };
  const page = () => words(<CharmsScreen charms={charms} />);
  expect(page()).toContain("Needs 2 more notches.");
  expect(page()).not.toContain("vercharm");
  change({ hints: true });
  expect(page()).toContain("Would overcharm you");
});
