import { useEffect, useMemo, useState } from "react";
import { areas } from "../data/areas.ts";
import { useGameFile, useTopic } from "../companion.ts";
import { decodeRows, type Picture, readPack } from "./pack.ts";

/** The game's small pictures, by their name in the game. */
export interface Art {
  /** Cut to what is drawn on it, except paintings. */
  picture(name: string): HTMLCanvasElement | undefined;
  /** The same as an address for CSS and <img>. */
  url(name: string): string | undefined;
}
const NONE: Art = { picture: () => undefined, url: () => undefined };

const paintings = new Set(Object.values(areas).map((a) => a.painting));

function draw(p: Picture): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = p.width;
  canvas.height = p.height;
  canvas.getContext("2d")!.putImageData(new ImageData(decodeRows(p, 0, p.height), p.width, p.height), 0, 0);
  return canvas;
}

/** Many icons have wide empty edges. Cut to a square around what can be seen. */
function trim(from: HTMLCanvasElement): HTMLCanvasElement {
  const { width, height } = from;
  const pixels = from.getContext("2d")!.getImageData(0, 0, width, height).data;
  let [left, top, right, bottom] = [width, height, 0, 0];
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      if (pixels[(y * width + x) * 4 + 3]! > 40) {
        left = Math.min(left, x);
        right = Math.max(right, x + 1);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y + 1);
      }
  if (right <= left) return from;
  const side = Math.max(right - left, bottom - top) + 4;
  const to = document.createElement("canvas");
  to.width = to.height = side;
  to.getContext("2d")!.drawImage(from, (side - left - right) / 2, (side - top - bottom) / 2);
  return to;
}

function makeArt(pack: Map<string, Picture>): Art {
  const canvases = new Map<string, HTMLCanvasElement>();
  const urls = new Map<string, string>();
  const picture = (name: string) => {
    const known = canvases.get(name);
    const source = pack.get(name);
    if (known || !source) return known;
    const canvas = paintings.has(name) ? draw(source) : trim(draw(source));
    canvases.set(name, canvas);
    return canvas;
  };
  return {
    picture,
    url(name) {
      const canvas = urls.has(name) ? undefined : picture(name);
      if (canvas) urls.set(name, canvas.toDataURL());
      return urls.get(name);
    },
  };
}

/** Fetches a file the game part says is finished; tries again a few times, the device may be busy starting the game. */
async function load(url: string, stop: AbortSignal): Promise<ArrayBuffer> {
  for (let wait = 1000; ; wait *= 3) {
    try {
      const answer = await fetch(url, { signal: stop });
      if (!answer.ok) throw new Error(`${answer.status}`);
      return await answer.arrayBuffer();
    } catch (error) {
      if (stop.aborted || wait > 30_000) throw error;
      await new Promise((r) => setTimeout(r, wait));
    }
  }
}

export function useArt(): Art {
  const ready = useTopic("pictures")?.art === true;
  const url = useGameFile("ori-wotw-companion/art.bin");
  const [art, setArt] = useState(NONE);
  useEffect(() => {
    if (!ready) return;
    const stop = new AbortController();
    load(url, stop.signal).then(
      (file) => setArt(makeArt(readPack(file))),
      (error: unknown) => stop.signal.aborted || console.warn("art.bin:", error),
    );
    return () => stop.abort();
  }, [ready, url]);
  return art;
}

/** The painted map of an area, decoded a strip at a time so that touches are still answered. */
export function useAreaMap(area: number | undefined): HTMLCanvasElement | undefined {
  const pictures = useTopic("pictures");
  const ready = area !== undefined && pictures?.maps.includes(area) === true;
  const url = useGameFile(`ori-wotw-companion/map-${area}.bin`);
  const [map, setMap] = useState<{ area: number; canvas: HTMLCanvasElement }>();
  useEffect(() => {
    if (!ready) return;
    const stop = new AbortController();
    void (async () => {
      const [picture] = readPack(await load(url, stop.signal)).values();
      if (!picture) return;
      const canvas = document.createElement("canvas");
      canvas.width = picture.width;
      canvas.height = picture.height;
      const context = canvas.getContext("2d")!;
      for (let y = 0; y < picture.height; y += 64) {
        const rows = Math.min(64, picture.height - y);
        context.putImageData(new ImageData(decodeRows(picture, y, rows), picture.width, rows), 0, y);
        await new Promise((r) => setTimeout(r));
        if (stop.signal.aborted) return;
      }
      setMap({ area, canvas });
    })().catch((error: unknown) => stop.signal.aborted || console.warn(`map-${area}.bin:`, error));
    return () => stop.abort();
  }, [ready, url, area]);
  return useMemo(() => (map && map.area === area ? map.canvas : undefined), [map, area]);
}
