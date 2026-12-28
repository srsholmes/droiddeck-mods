// @vitest-environment happy-dom
import { act, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { expect, test } from "vitest";
import { chapterOf } from "../data/chapters.ts";
import { ChapterScreen } from "./chapter.tsx";
import { SuitScreen } from "./suit.tsx";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

function show(screen: ReactNode) {
  const host = document.createElement("div");
  act(() => createRoot(host).render(screen));
  return host;
}

test("a wrong tick on the only cache of a chapter can be undone, also after the screen was away", () => {
  const map = "d1_trainstation_05";
  const undone: string[] = [];
  const props = {
    hints: true,
    onHints: () => {},
    chapter: chapterOf(map)!,
    map,
    found: new Set(["KLEINERSLAB"]),
    onMark: () => {},
    onUnmark: (id: string) => undone.push(id),
  };
  const buttons = (host: HTMLElement) => [...host.querySelectorAll("button")];
  const [undo, ...others] = buttons(show(<ChapterScreen {...props} undo="KLEINERSLAB" />));
  expect([undo?.textContent, others]).toEqual(["Undo tick", []]);
  act(() => undo!.click());
  expect(undone).toEqual(["KLEINERSLAB"]);
  expect(buttons(show(<ChapterScreen {...props} />))).toEqual([]);
});

test("a reload is not shown: it is over before the next reading", () => {
  const ammo = { type: "SMG1", clip: 12, reloading: true, stock: { SMG1: 90 } } as const;
  const text = show(<SuitScreen hints vitals={{ health: 80 }} ammo={ammo} seen={new Set()} />).textContent;
  expect(text).toContain("In the gun");
  expect(text).not.toContain("Reloading");
});
