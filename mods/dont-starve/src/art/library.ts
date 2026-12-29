import { useSyncExternalStore } from "react";
import type { DroidDeckBridge } from "@mods/kit";
import { layOut, readAtlas, readFont, type BitmapFont, type Rect } from "./atlas.ts";
import { openTexture, readRegion, type Texture } from "./ktex.ts";
import { unzip } from "./zip.ts";

/**
 * Everything the page draws with comes out of the player's own copy of the game, while it runs.
 * Nothing of it is in this package. Any failure means a plainer page, never a broken one.
 */
const FONT = "data/fonts/belisaplumilla100.zip";

/** Parts of the round badges and the moon, inside data/anim/<name>.zip. The game has no list of these, so they were measured. */
const PARTS: Record<string, { size: [number, number]; at: Record<string, Rect> }> = {
  health: badge({ x: 290, y: 71, w: 40, h: 38 }),
  hunger: badge({ x: 223, y: 70, w: 38, h: 52 }),
  sanity: badge({ x: 221, y: 71, w: 41, h: 50 }),
  moon_phases: {
    size: [256, 128],
    at: { full: moon(10, 10), quarter: moon(70, 10), threequarter: moon(130, 10), half: moon(190, 10), new: moon(10, 70) },
  },
};
function badge(icon: Rect) {
  return { size: [512, 256] as [number, number], at: { ring: { x: 6, y: 7, w: 67, h: 70 }, fill: { x: 86, y: 6, w: 55, h: 55 }, icon } };
}
function moon(x: number, y: number): Rect {
  return { x, y, w: 40, h: 40 };
}

let bridge: DroidDeckBridge | null = null;
const listeners = new Set<() => void>();
const pictures = new Map<string, string>();
const asked = new Set<string>();
const sheets = new Map<string, Promise<{ texture: Texture; at: Map<string, Rect> }>>();
let lettering: { font: BitmapFont; sheet: ImageBitmap } | undefined;

const changed = () => listeners.forEach((fn) => fn());
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => void listeners.delete(fn);
};
const quietly = (what: string) => (error: unknown) => console.warn(`[dont-starve] no ${what}`, error);

async function bytes(path: string): Promise<Uint8Array> {
  const res = await fetch(bridge!.gameFileUrl(path));
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  return new Uint8Array(await res.arrayBuffer());
}

export function startArt(from: DroidDeckBridge) {
  bridge = from;
  void bytes(FONT)
    .then(async (zip) => {
      const font = readFont(new TextDecoder().decode(await unzip(zip, "font.fnt")));
      const t = openTexture(await unzip(zip, "font.tex"));
      lettering = { font, sheet: await createImageBitmap(new ImageData(readRegion(t, 0, 0, t.width, t.height), t.width, t.height)) };
      changed();
    })
    .catch(quietly("lettering"));
}

function sheet(name: string) {
  let found = sheets.get(name);
  if (!found) {
    const load = async () => {
      const parts = PARTS[name];
      if (parts) {
        const texture = openTexture(await unzip(await bytes(`data/anim/${name}.zip`), "atlas-0.tex"));
        if (texture.width !== parts.size[0] || texture.height !== parts.size[1]) throw new Error(`${name} looks different in this version`);
        return { texture, at: new Map(Object.entries(parts.at)) };
      }
      const [tex, xml] = await Promise.all([bytes(`data/images/${name}.tex`), bytes(`data/images/${name}.xml`)]);
      const texture = openTexture(tex);
      return { texture, at: readAtlas(new TextDecoder().decode(xml), texture.width, texture.height) };
    };
    found = load();
    found.catch(quietly(name));
    sheets.set(name, found);
  }
  return found;
}

async function cut(name: string, part: string) {
  const { texture, at } = await sheet(name);
  const rect = at.get(part);
  if (!rect) return;
  const canvas = new OffscreenCanvas(rect.w, rect.h);
  canvas.getContext("2d")!.putImageData(new ImageData(readRegion(texture, rect.x, rect.y, rect.w, rect.h), rect.w, rect.h), 0, 0);
  pictures.set(`${name}/${part}`, URL.createObjectURL(await canvas.convertToBlob()));
  // Paintings are big and used once: let go of the raw file.
  if (name.startsWith("bg_")) sheets.delete(name);
  changed();
}

/** Address of one picture from the game, or undefined until (or unless) it could be read. */
export function usePicture(name: string, part: string): string | undefined {
  const key = `${name}/${part}`;
  const url = useSyncExternalStore(subscribe, () => pictures.get(key));
  if (!url && bridge && !asked.has(key)) {
    asked.add(key);
    queueMicrotask(() => void cut(name, part).catch(() => {}));
  }
  return url;
}

export const useLettering = () => useSyncExternalStore(subscribe, () => lettering);
export { layOut };
