// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { act, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { expect, test } from "vitest";
import { TopLine } from "./parts/top-line.tsx";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const newest = (name: string) => {
  const lines = readFileSync(join(import.meta.dirname, `../fixtures/${name}.jsonl`), "utf8")
    .trim()
    .split("\n");
  return Object.fromEntries(lines.map((l) => JSON.parse(l)).map((m) => [m.t, m]));
};

test("with several players, every screen of a run says whose it is", () => {
  const { run, offers } = newest("level-up-two-players");
  const root = createRoot(document.body);
  const show = (node: ReactNode) => act(() => root.render(node));
  const line = (more: object) => {
    show(<TopLine run={{ ...run, ...more }} offers={offers} />);
    return document.body.textContent;
  };
  expect(line({})).toContain("Player 1, 1 more to come");
  expect(line({ phase: "shop" })).toContain("Player 1, before wave 7");
  expect(line({ phase: "wave", left: 9 })).toContain("Player 1, wave 7 of 20");
  expect(line({ coop: undefined })).not.toContain("Player 1");
});
