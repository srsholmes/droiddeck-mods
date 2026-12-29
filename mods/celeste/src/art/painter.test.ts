import { afterEach, expect, test, vi } from "vitest";
import type { ChapterArt, Gallery } from "./gallery.ts";
import type { MapRoom } from "./map-file.ts";
import { Painter } from "./painter.ts";

afterEach(() => vi.unstubAllGlobals());

test("the map of the whole chapter keeps false walls closed", () => {
  vi.stubGlobal("document", { createElement: () => ({ getContext: () => ({ putImageData: (image: unknown) => void drawn.push(image as ImageData) }) }) });
  vi.stubGlobal(
    "ImageData",
    class {
      data: Uint8ClampedArray;
      constructor(w: number, h: number) {
        this.data = new Uint8ClampedArray(w * h * 4);
      }
    },
  );
  const drawn: ImageData[] = [];
  const stone = { width: 1, height: 1, getContext: () => ({ getImageData: () => ({ data: [100, 100, 100, 255] }) }) };
  const art = { front: new Map([["3", { sheet: "stone" }]]), back: new Map(), map: { rooms: new Map() } } as unknown as ChapterArt;
  const painter = new Painter(art, { get: () => ({ canvas: stone }) } as unknown as Gallery);
  const room = (name: string, solids: string[], things: object[]) => ({ name, x: 0, y: 0, w: 32, h: 24, solids, back: [], things }) as unknown as MapRoom;
  painter.overview(room("all wall", ["3333", "3333", "3333"], []));
  painter.overview(room("pocket", ["3333", "3003", "3333"], [{ name: "fakeWall", x: 8, y: 8, w: 16, h: 8, has: { tiletype: "3" } }]));
  painter.overview(room("open", ["3333", "3003", "3333"], []));
  expect(drawn[1]!.data).toEqual(drawn[0]!.data);
  expect(drawn[2]!.data).not.toEqual(drawn[0]!.data);
});
