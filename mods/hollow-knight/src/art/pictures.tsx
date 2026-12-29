import { readStored, writeStored } from "@mods/kit";
import { createContext, useContext, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useGameFile, useTopic } from "../companion.ts";
import type { Art } from "../protocol.ts";

const FOLDER = "BepInEx/plugins/DroidDeckHollowKnight";
const REMEMBER = "hollow-knight.art";
const none: Art = { stamp: "", done: false, sheets: [], pics: {} };

/** The list from the last game, so the waiting screen has its painting before the game speaks. */
const remembered = () => readStored(REMEMBER, (v) => (isArt(v) ? v : undefined)) ?? none;
const isArt = (v: unknown): v is Art => typeof v === "object" && v !== null && Array.isArray((v as Art).sheets) && typeof (v as Art).pics === "object";

export interface Picture {
  image: HTMLImageElement;
  /** Place on the sheet, pixels from the top left. */
  x: number;
  y: number;
  w: number;
  h: number;
}
type Find = (name: string) => Picture | undefined;
type Blank = (name: string) => boolean;

const Pictures = createContext<{ find: Find; blank: Blank }>({ find: () => undefined, blank: () => false });

/**
 * Loads the sheets the mod wrote, each one when something on it is first asked for: they are large, and most of the map is not known for
 * most of the game. A picture exists only once its sheet has loaded, so nothing ever shows as broken.
 */
export function ArtProvider({ children }: { children: ReactNode }) {
  const live = useTopic("art");
  const base = useGameFile(`${FOLDER}/art/`);
  const [kept] = useState(remembered);
  const art = live ?? kept;
  const [loaded, setLoaded] = useState<Record<string, HTMLImageElement>>({});

  useEffect(() => {
    if (live?.done && live.sheets.length > 0) writeStored(REMEMBER, live);
  }, [live]);

  const urls = art.sheets.map((s) => (s.file ? `${base}${s.file}?v=${art.stamp}` : "")).join("|");
  const asked = useRef(new Set<string>());
  const load = useRef((url: string) => {
    if (asked.current.has(url)) return;
    asked.current.add(url);
    const image = new Image();
    image.onload = () => setLoaded((was) => ({ ...was, [url]: image }));
    image.src = url;
  });

  const value = useMemo(() => {
    const list = urls.split("|");
    const find: Find = (name) => {
      const at = art.pics[name];
      const url = at && list[at[0]!];
      if (!url || at[3] === 0) return undefined;
      const image = loaded[url];
      if (!image) load.current(url);
      return image && at ? { image, x: at[1]!, y: at[2]!, w: at[3]!, h: at[4]! } : undefined;
    };
    return { find, blank: (name: string) => art.pics[name]?.[3] === 0 };
  }, [art, loaded, urls]);
  return <Pictures value={value}>{children}</Pictures>;
}

export const usePictures = () => useContext(Pictures).find;
/** Whether the game itself has nothing to show under a name. */
export const useBlank = () => useContext(Pictures).blank;

/** One picture out of a sheet, scaled by `scale`. */
function crop(p: Picture, scale: number): CSSProperties {
  return {
    width: p.w * scale,
    height: p.h * scale,
    backgroundImage: `url("${p.image.src}")`,
    backgroundSize: `${p.image.naturalWidth * scale}px ${p.image.naturalHeight * scale}px`,
    backgroundPosition: `${-p.x * scale}px ${-p.y * scale}px`,
    backgroundRepeat: "no-repeat",
  };
}

/** A picture that fits a square of `size` CSS px, or the fallback until the game has copied it. */
export function Pic({ name, size, className = "", children }: { name: string; size: number; className?: string; children?: ReactNode }) {
  const picture = usePictures()(name);
  return (
    <span aria-hidden className={`grid shrink-0 place-items-center ${className}`} style={{ width: size, height: size }}>
      {picture ? <span style={crop(picture, Math.min(size / picture.w, size / picture.h))} /> : children}
    </span>
  );
}

/** A painting that covers a box of w by h CSS px. */
export function Cover({ name, w, h, style }: { name: string; w: number; h: number; style?: CSSProperties }) {
  const picture = usePictures()(name);
  if (!picture || !w || !h) return null;
  const scale = Math.max(w / picture.w, h / picture.h);
  return (
    <div data-clip aria-hidden className="absolute inset-0 grid place-items-center overflow-hidden" style={style}>
      <span className="shrink-0" style={crop(picture, scale)} />
    </div>
  );
}
