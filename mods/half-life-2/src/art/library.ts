import { useSyncExternalStore } from "react";
import type { DroidDeckBridge } from "@mods/kit";
import { chapterTitles } from "./titles.ts";
import { readPart } from "./part.ts";
import { readVpkIndex, type VpkEntry } from "./vpk.ts";
import { decodeVtf } from "./vtf.ts";

/** Where the player's own copy of the game keeps what the page draws with. Nothing of it is in this package. */
const FONTS = [
  ["HL2 HUD", "400", "hl2/resource/halflife2.ttf"],
  ["HL2 Text", "300", "hl2_complete/resource/gordin-light.ttf"],
  ["HL2 Text", "400", "hl2_complete/resource/gordin-regular.ttf"],
  ["HL2 Text", "600", "hl2_complete/resource/gordin-semibold.ttf"],
] as const;
const TITLES = "hl2/resource/hl2_english.txt";
const PACK = "hl2_complete/hl2_complete_misc";

export const painting = (n: number) => `materials/console/background0${n}.vtf`;
export const chapterPicture = (key: string) => `materials/vgui/hl2/chapters/chapter${key}.vtf`;
export const LAMBDA = "materials/vgui/hl2/achievements/hl2_find_alllambdas.vtf";
const wanted = (path: string) =>
  /^materials\/(console\/background0\d|vgui\/hl2\/chapters\/chapter\d+a?|vgui\/hl2\/achievements\/hl2_find_alllambdas)\.vtf$/.test(path);

interface Art {
  /** The HUD font is there, so weapon drawings can be used. Without it a weapon is a word. */
  hud: boolean;
  titles: Record<string, string>;
  pictures: Record<string, string>;
}

let art: Art = { hud: false, titles: {}, pictures: {} };
const listeners = new Set<() => void>();
const set = (next: Partial<Art>) => {
  art = { ...art, ...next };
  listeners.forEach((fn) => fn());
};

let bridge: DroidDeckBridge | null = null;
let index: Promise<Map<string, VpkEntry>> | null = null;
/** One at a time, so a slow device never reads several archives at once. */
let queue: Promise<unknown> = Promise.resolve();
const asked = new Set<string>();

async function bytes(path: string): Promise<ArrayBuffer> {
  const res = await fetch(bridge!.gameFileUrl(path));
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  return res.arrayBuffer();
}

/** Any failure means a plainer page, never a broken one. */
const quietly = (what: string) => (error: unknown) => console.warn(`[half-life-2] no ${what}`, error);

export function startArt(from: DroidDeckBridge) {
  bridge = from;
  for (const [family, weight, path] of FONTS)
    void bytes(path)
      .then((data) => new FontFace(family, data, { weight }).load())
      .then((font) => {
        document.fonts.add(font);
        if (family === "HL2 HUD") set({ hud: true });
      })
      .catch(quietly(path));
  void bytes(TITLES)
    .then((data) => set({ titles: chapterTitles(new TextDecoder("utf-16le").decode(data)) }))
    .catch(quietly(TITLES));
  index = bytes(`${PACK}_dir.vpk`).then((data) => readVpkIndex(data, wanted));
  index.catch(quietly("pictures"));
}

function ask(path: string) {
  if (!bridge || !index || asked.has(path)) return;
  asked.add(path);
  queue = queue
    .then(async () => {
      const entry = (await index)?.get(path);
      if (!entry) return;
      const url = bridge!.gameFileUrl(`${PACK}_${String(entry.archive).padStart(3, "0")}.vpk`);
      const { width, height, rgba } = decodeVtf(await readPart(url, entry));
      // Chapter pictures fill only the top left of their canvas.
      const [w, h] = path.includes("/chapters/") ? [152, 86] : [width, height];
      const canvas = new OffscreenCanvas(w, h);
      canvas.getContext("2d")!.putImageData(new ImageData(rgba, width, height), 0, 0);
      set({ pictures: { ...art.pictures, [path]: URL.createObjectURL(await canvas.convertToBlob()) } });
    })
    .catch(quietly(path));
}

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => void listeners.delete(fn);
};

export const useArt = () => useSyncExternalStore(subscribe, () => art);

/** Address of a picture, or undefined until (or unless) it could be read. */
export function usePicture(path: string): string | undefined {
  const url = useSyncExternalStore(subscribe, () => art.pictures[path]);
  if (!url) queueMicrotask(() => ask(path));
  return url;
}
