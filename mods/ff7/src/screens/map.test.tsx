// @vitest-environment happy-dom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, test, vi } from "vitest";
import type { LoadedScene } from "../state/scene.ts";
import { change } from "../settings.ts";
import { MapScreen } from "./map.tsx";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
afterEach(() => vi.restoreAllMocks());

const scene = (rev: number, width: number): LoadedScene => ({
  id: 100 + rev,
  rev,
  painting: { width, height: 352, pixels: new Uint8ClampedArray(width * 352 * 4), x: 0, y: 0 },
  project: ([x, y]) => ({ x, y: -y }),
  plan: { things: [], doors: [{ to: 200, at: [0, 0, 0] }], saves: [] },
  floor: [],
});

test("nothing of the last scene stays when a narrower one follows", () => {
  const complaints = vi.spyOn(console, "error").mockImplementation(() => {});
  // happy-dom lays nothing out, so give every element the panel's size
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(538);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockImplementation(function (this: HTMLElement) {
    return this.tagName === "MAIN" ? 405 : 48;
  });
  const el = document.body.appendChild(document.createElement("div"));
  const root = createRoot(el);
  change({ hints: true });
  const show = (s: LoadedScene) =>
    act(() =>
      root.render(<MapScreen moment={0} gil={0} leader={{ name: "Cloud" }} places={new Map()} scene={s} field={{ id: s.id, rev: s.rev, you: [10, 10, 0] }} />),
    );
  const seen = () => ({ paintings: [...el.querySelectorAll("canvas")].map((c) => c.width), exits: el.querySelectorAll("circle[r='6.5']").length });

  for (const width of [480, 224, 640]) {
    show(scene(width, width));
    // the painting, and the same one blurred behind it
    expect(seen()).toEqual({ paintings: [width, width], exits: 1 });
  }
  expect(complaints).not.toHaveBeenCalled(); // React warns here about two children with one key
  act(() => root.unmount());
});
