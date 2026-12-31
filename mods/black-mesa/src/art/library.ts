import { createShelf } from "@mods/art";
import { usePiece } from "@mods/art/react";
import type { DroidDeckBridge } from "@mods/kit";
import { decodeVtf, NO_PARTS, readPart, readVpkIndex, vpkFile, type VpkEntry } from "@mods/source";
import { useSyncExternalStore } from "react";
import { findEdges } from "./drawing.ts";

/**
 * Pictures and the HUD typeface out of the player's own copy of the game. Nothing of it is in this package, and every
 * screen has drawings of ours for when a piece is missing. The archives are the ones gameinfo.txt names.
 */
const MISC = "bms/bms_misc";
const TEXTURES = "bms/bms_textures";
const FONT = "resource/din1451alt.ttf";
export const FIGURE = "hud_widget01";

export const painting = (chapter: number) => `ui/campaign/images/chapter${chapter}.jpg`;
const drawing = (name: string) => `materials/vgui/hud/${name}.vtf`;

/** What pack a file is in, and what is worth remembering of that pack's index. */
const packOf = (path: string) => (path.startsWith("materials/") ? TEXTURES : MISC);
const wanted = (path: string) => path === FONT || /^ui\/campaign\/images\/chapter\d+\.jpg$/.test(path) || /^materials\/vgui\/hud\/[a-z0-9_]+\.vtf$/.test(path);

let bridge: DroidDeckBridge | undefined;
const indexes = new Map<string, Promise<Map<string, VpkEntry>>>();

function indexOf(pack: string) {
  let index = indexes.get(pack);
  if (!index) {
    index = (async () => {
      const res = await fetch(bridge!.gameFileUrl(`${pack}_dir.vpk`));
      if (!res.ok) throw new Error(`${pack}_dir.vpk: ${res.status}`);
      return readVpkIndex(await res.arrayBuffer(), wanted);
    })();
    indexes.set(pack, index);
    index.catch(() => indexes.delete(pack)); // so that asking again reads it again
  }
  return index;
}

/** Set once an archive turned out to be served only whole: then no more pictures are asked for in this session. */
let noParts = false;

async function read(path: string): Promise<ArrayBuffer> {
  if (noParts) throw new Error(NO_PARTS);
  const pack = packOf(path);
  const entry = (await indexOf(pack)).get(path);
  if (!entry) throw new Error(`not in ${pack}`);
  return readPart(bridge!.gameFileUrl(vpkFile(pack, entry)), entry).catch((error: Error) => {
    noParts ||= error.message === NO_PARTS;
    throw error;
  });
}

/** One at a time, so a slow device never reads several archives at once. */
const shelf = createShelf<string>({
  ready: () => bridge !== undefined,
  async make(path) {
    const file = await read(path);
    if (path === FONT) {
      document.fonts.add(await new FontFace("Black Mesa HUD", file).load());
      return path;
    }
    if (path.endsWith(".jpg")) return URL.createObjectURL(new Blob([file], { type: "image/jpeg" }));
    return drawingUrl(file, path === drawing(FIGURE));
  },
});

/** How much larger than the texture a drawing is made. Its edges are found after that, so they come out sharp. */
const LARGER = 4;

async function drawingUrl(file: ArrayBuffer, plain: boolean): Promise<string | undefined> {
  const { width, height, rgba } = decodeVtf(file);
  const small = new OffscreenCanvas(width, height);
  small.getContext("2d")!.putImageData(new ImageData(rgba, width, height), 0, 0);
  if (plain) return URL.createObjectURL(await small.convertToBlob());
  const [w, h] = [width * LARGER, height * LARGER];
  const large = new OffscreenCanvas(w, h).getContext("2d", { willReadFrequently: true })!;
  large.imageSmoothingQuality = "high";
  large.drawImage(small, 0, 0, w, h);
  const points = large.getImageData(0, 0, w, h);
  const box = findEdges(points.data, w);
  if (!box) return undefined;
  const cut = new OffscreenCanvas(box.width, box.height);
  cut.getContext("2d")!.putImageData(points, -box.x, -box.y);
  return URL.createObjectURL(await cut.convertToBlob());
}

export function startArt(from: DroidDeckBridge) {
  bridge = from;
  shelf.want(FONT);
  shelf.want(drawing(FIGURE));
  shelf.again();
  // A new start of the game: what could not be read before may be there now, and an update may have moved everything.
  let session: string | undefined;
  from.onMessage((line) => {
    const now = /"session":\s*"([^"]*)"/.exec(line)?.[1];
    if (now === undefined || now === session) return;
    session = now;
    noParts = false;
    indexes.clear();
    shelf.again();
  });
}

/** Address of a chapter's painting, or undefined until (or unless) it could be read. */
export const usePainting = (chapter: number | undefined) => usePiece(shelf, chapter === undefined ? undefined : painting(chapter));
/** The same for a drawing of the HUD, white on nothing. */
export const useDrawing = (name: string | undefined) => usePiece(shelf, name === undefined ? undefined : drawing(name));
/** For Setup: how the reading went so far. */
export function useArtState(): "yes" | "some" | "no" | "not yet" {
  const font = usePiece(shelf, FONT);
  const figure = usePiece(shelf, drawing(FIGURE));
  const failures = useSyncExternalStore(shelf.subscribe, shelf.failures);
  if (failures.length) return font || figure ? "some" : "no";
  return font && figure ? "yes" : "not yet";
}
