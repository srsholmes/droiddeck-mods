import { afterEach, expect, test, vi } from "vitest";
import { groundSheet } from "./sheet.ts";

afterEach(() => vi.unstubAllGlobals());
/** A sheet on a page without pictures: what was painted, and where it was put. */
function start() {
  vi.stubGlobal("document", { createElement: () => ({ width: 0, height: 0, getContext: () => ({}) }) });
  const puts: [number, number][] = [];
  const g = { drawImage: (_: unknown, x: number, y: number) => puts.push([x, y]) } as unknown as CanvasRenderingContext2D;
  const painted: { x: number; y: number }[] = [];
  const agains: boolean[] = [];
  const sheet = groundSheet();
  let missing = false;
  const show = (x: number, y: number, { scale = 2, from = ["map"] as unknown[], width = 400 } = {}) =>
    sheet(g, { at: { x, y }, scale, width, height: 300 }, 1, from, (_, wider, again) => (painted.push(wider.at), agains.push(again), missing));
  return { show, painted, agains, puts, more: (yes: boolean) => (missing = yes) };
}

test("a drive moves the sheet, and it is painted anew only at its edge", () => {
  const { show, painted, puts } = start();
  show(0, 0);
  show(10, 5);
  show(80, 0);
  expect(painted).toEqual([{ x: 0, y: 0 }]);
  expect(puts).toEqual([[-160, -160], [-180, -150], [-320, -160]]); // prettier-ignore
  show(81, 0);
  expect(painted).toHaveLength(2);
  expect(puts.at(-1)).toEqual([-160, -160]);
});

test("it is painted anew for another zoom, when something new came, and as long as something is missing", () => {
  const { show, painted, agains, more } = start();
  show(0, 0);
  show(0, 0, { scale: 4 });
  show(0, 0, { scale: 4, from: ["map", "picture"] });
  expect(painted).toHaveLength(3);
  show(0, 0, { scale: 4, from: ["map", "picture"], width: 420 });
  expect(painted).toHaveLength(4);
  more(true);
  expect(show(0, 0)).toBe(true);
  more(false);
  expect(show(1, 0)).toBe(false);
  expect(show(1, 0)).toBe(false);
  expect(painted).toHaveLength(6);
  expect(painted.at(-1)).toEqual({ x: 0, y: 0 }); // added to the same sheet, which only moved
  expect(agains).toEqual([false, false, false, false, false, true]);
});
