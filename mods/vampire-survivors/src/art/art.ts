import { objects, pieces } from "./ranges.ts";
import { keepTrying } from "./retry.ts";
import { type Entry, FONT, font, nameOf, type Picture, picture, type Rect, rect, remote, SPRITE, TEXTURE, toPicture } from "./unity.ts";

/** The game's own pictures, read from the player's install. Every part can be missing: the page works without. */
export interface Art {
  /** Picture as a data URL, with its size in the game's pixels. */
  icons: Map<string, Cut>;
  parts: Map<string, Cut>;
  painting?: string;
}
export interface Cut {
  url: string;
  w: number;
  h: number;
}

const DATA = "VampireSurvivors_Data/";
export const FILES = {
  icons: `${DATA}resources.assets`,
  parts: `${DATA}sharedassets0.assets`,
  painting: `${DATA}globalgamemanagers.assets`,
  paintingData: `${DATA}globalgamemanagers.assets.resS`,
};
export type Urls = Record<keyof typeof FILES, string>;

const ICONS = "tps_lossless_icons";
/** What the page uses of the game's window parts. */
const PARTS = new Set(["frame5_c4", "button_c8_normal", "button_c9_normal", "TreasureIdle_01", "TreasureOpen_03"]);
const empty: Art = { icons: new Map(), parts: new Map() };
let art = empty;
let begun = false;
const listeners = new Set<() => void>();

export const getArt = () => art;
export const watchArt = (fn: () => void) => {
  listeners.add(fn);
  return () => void listeners.delete(fn);
};
const add = (more: Partial<Art>) => {
  art = { ...art, ...more };
  for (const fn of listeners) fn();
};

function canvasOf(p: Picture): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = p.width;
  canvas.height = p.height;
  canvas.getContext("2d")!.putImageData(new ImageData(p.rgba, p.width, p.height), 0, 0);
  return canvas;
}

/** One rectangle, right way up. The sheet has its bottom row on top, so its rectangles start at `y` from above. */
function cutOut(sheet: HTMLCanvasElement, r: Rect): Cut {
  const canvas = document.createElement("canvas");
  canvas.width = r.w;
  canvas.height = r.h;
  const c = canvas.getContext("2d")!;
  c.scale(1, -1);
  c.drawImage(sheet, r.x, r.y, r.w, r.h, 0, -r.h, r.w, r.h);
  return { url: canvas.toDataURL(), w: r.w, h: r.h };
}

const rects = (list: { entry: Entry; bytes: Uint8Array }[]) =>
  list.flatMap(({ entry, bytes }) => {
    if (entry.type !== SPRITE) return [];
    try {
      return [rect(bytes)];
    } catch {
      return []; // one odd entry costs one picture
    }
  });

/** The small pictures and the windows. Rectangles for both sheets lie in the first file, some of the second in its own. */
async function sheets(urls: Urls) {
  const inIcons = await objects(urls.icons, (list) =>
    list.filter((e) => e.type === SPRITE || (e.type === TEXTURE && e.size > 1 << 20 && e.size < (1 << 20) + 400)),
  );
  const sheet = inIcons.find((o) => o.entry.type === TEXTURE && nameOf(o.bytes) === ICONS);
  const all = rects(inIcons);
  if (sheet) {
    const canvas = canvasOf(picture(sheet.bytes));
    const icons = new Map<string, Cut>();
    for (const r of all) if (r.file === 0 && r.picture === sheet.entry.id) icons.set(r.name, cutOut(canvas, r));
    add({ icons });
  }
  const inParts = await objects(urls.parts, (list) =>
    list.filter((e) => e.type === SPRITE || e.type === FONT || (e.type === TEXTURE && e.size > 4 << 20 && e.size < (4 << 20) + 400)),
  );
  const window = inParts.find((o) => o.entry.type === TEXTURE && nameOf(o.bytes) === "UI");
  if (window) {
    const canvas = canvasOf(picture(window.bytes));
    const parts = new Map<string, Cut>();
    const own = rects(inParts).filter((r) => r.file === 0);
    for (const r of [...all.filter((a) => a.file !== 0), ...own]) if (PARTS.has(r.name) && r.picture === window.entry.id) parts.set(r.name, cutOut(canvas, r));
    add({ parts });
  }
  const letters = inParts.find((o) => o.entry.type === FONT);
  if (letters) {
    const face = new FontFace("Game", font(letters.bytes), { weight: "400" });
    document.fonts.add(await face.load());
  }
}

/** The painted vampire under the blood moon: the one tall picture without a name. */
async function painting(urls: Urls) {
  const found = await objects(urls.painting, (list) => list.filter((e) => e.type === TEXTURE && e.size < 400));
  const where = found.map((o) => remote(o.bytes)).find((r) => r && r.channels === 3 && r.height >= 1024 && r.height > r.width);
  if (!where) return;
  const [pixels] = await pieces(urls.paintingData, [where]);
  const full = canvasOf(toPicture(where.width, where.height, where.channels, pixels!));
  const canvas = document.createElement("canvas");
  canvas.width = Math.min(1100, where.width);
  canvas.height = Math.round((canvas.width * where.height) / where.width);
  const c = canvas.getContext("2d")!;
  c.scale(1, -1);
  c.imageSmoothingQuality = "high";
  c.drawImage(full, 0, -canvas.height, canvas.width, canvas.height);
  add({ painting: canvas.toDataURL("image/jpeg", 0.88) });
}

/** Starts reading, once. Whatever fails stays missing, with a line for the developer. */
export async function loadArt(urls: Urls) {
  if (begun) return;
  begun = true;
  await keepTrying(
    [painting, sheets].map((step) => () => step(urls)),
    (e) => console.warn(`[art] ${e.message}`),
  );
}
