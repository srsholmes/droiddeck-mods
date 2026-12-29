import { useEffect, useRef, useState } from "react";
import { useGameFile, useTopic } from "../companion.ts";
import { decodeRows, type Picture, readPack } from "./pack.ts";

/** The game's small pictures, by their name in the game. */
export interface Art {
  /** Cut to what is drawn on it. */
  picture(name: string): HTMLCanvasElement | undefined;
  /** The same as an address for <img>. */
  url(name: string): string | undefined;
}
const NONE: Art = { picture: () => undefined, url: () => undefined };

function canvasOf(width: number, height: number) {
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [width, height];
  return [canvas, canvas.getContext("2d")!] as const;
}

/** Many icons have wide empty edges. Cut to a square around what can be seen. */
function trimmed(p: Picture): HTMLCanvasElement {
  const { width, height } = p;
  const [from, context] = canvasOf(width, height);
  const pixels = decodeRows(p, 0, height);
  context.putImageData(new ImageData(pixels, width, height), 0, 0);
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
  const [to, target] = canvasOf(side, side);
  target.drawImage(from, (side - left - right) / 2, (side - top - bottom) / 2);
  return to;
}

function makeArt(pack: Map<string, Picture>): Art {
  const canvases = new Map<string, HTMLCanvasElement>();
  const urls = new Map<string, string>();
  const picture = (name: string) => {
    const known = canvases.get(name);
    const source = pack.get(name);
    if (known || !source) return known;
    const canvas = trimmed(source);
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

/** Fetches a file the game side says is finished; tries again a few times, the device may be busy starting the game. */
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

const FOLDER = "ori-bf-companion";

export function useArt(): Art {
  const ready = useTopic("pictures")?.art === true;
  const url = useGameFile(`${FOLDER}/art.bin`);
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

/** Decodes a strip at a time, so that touches are still answered. `step` 2: half the size, a quarter of the memory. */
async function decode(picture: Picture, step: 1 | 2, stop: AbortSignal): Promise<HTMLCanvasElement | undefined> {
  const { width, height } = picture;
  const [canvas, context] = canvasOf(width / step, height / step);
  const [strip, on] = canvasOf(width, 64);
  for (let y = 0; y < height; y += 64) {
    const rows = Math.min(64, height - y);
    const part = new ImageData(decodeRows(picture, y, rows), width, rows);
    if (step === 1) context.putImageData(part, 0, y);
    else {
      on.putImageData(part, 0, 0);
      context.drawImage(strip, 0, 0, width, rows, 0, y / step, width / step, rows / step);
    }
    await new Promise((r) => setTimeout(r));
    if (stop.aborted) return undefined;
  }
  return canvas;
}

export type Paintings = ReadonlyMap<string, HTMLCanvasElement>;

/**
 * The painted maps of these areas. The first one, where Ori is, comes first and in full size; the others at half size,
 * because all of them in full would take over 100 MB. One that was full becomes small when Ori has left it.
 */
export function usePaintings(wanted: string[]): Paintings {
  const finished = useTopic("pictures")?.maps;
  const address = useGameFile(`${FOLDER}/map-AREA.bin`);
  const kept = useRef(new Map<string, { canvas: HTMLCanvasElement; full: boolean }>());
  const [paintings, setPaintings] = useState<Paintings>(new Map());
  const list = wanted.filter((a) => finished?.includes(a)).join(" ");
  useEffect(() => {
    const stop = new AbortController();
    const have = kept.current;
    const areas = list ? list.split(" ") : [];
    const show = () => setPaintings(new Map([...have].map(([area, { canvas }]) => [area, canvas])));
    void (async () => {
      for (const area of areas) {
        const full = area === wanted[0];
        const old = have.get(area);
        if (old && (old.full || !full)) continue;
        try {
          const [picture] = readPack(await load(address.replace("AREA", area), stop.signal)).values();
          const canvas = picture && (await decode(picture, full ? 1 : 2, stop.signal));
          if (stop.signal.aborted) return;
          if (canvas) have.set(area, { canvas, full });
          show();
        } catch (error) {
          if (stop.signal.aborted) return;
          console.warn(`map-${area}.bin:`, error);
        }
      }
      for (const [area, { canvas, full }] of have)
        if (full && area !== wanted[0]) {
          const [small, context] = canvasOf(canvas.width / 2, canvas.height / 2);
          context.drawImage(canvas, 0, 0, small.width, small.height);
          have.set(area, { canvas: small, full: false });
        }
      show();
    })();
    return () => stop.abort();
  }, [list, address, wanted[0]]);
  return paintings;
}
