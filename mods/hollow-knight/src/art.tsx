import { createContext, useContext, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { useGameFile, useTopic } from "./companion.ts";
import type { Art } from "./protocol.ts";

const FOLDER = "BepInEx/plugins/DroidDeckHollowKnight";
const REMEMBER = "hollow-knight.art";
const none: Art = { stamp: "", done: false, sheets: [], pics: {} };

/** The list from the last game, so the waiting screen has its painting before the game speaks. */
function remembered(): Art {
  try {
    return (JSON.parse(localStorage.getItem(REMEMBER) ?? "null") as Art | null) ?? none;
  } catch {
    return none;
  }
}

export interface Picture {
  image: HTMLImageElement;
  /** Place on the sheet, pixels from the top left. */
  x: number;
  y: number;
  w: number;
  h: number;
}
type Find = (name: string) => Picture | undefined;

const Pictures = createContext<Find>(() => undefined);

/** Loads the sheets the mod wrote. A picture exists only once its sheet has loaded, so nothing ever shows as broken. */
export function ArtProvider({ children }: { children: ReactNode }) {
  const live = useTopic("art");
  const base = useGameFile(`${FOLDER}/art/`);
  const [kept] = useState(remembered);
  const art = live ?? kept;
  const [loaded, setLoaded] = useState<Record<string, HTMLImageElement>>({});

  useEffect(() => {
    if (!live?.done || live.sheets.length === 0) return;
    try {
      localStorage.setItem(REMEMBER, JSON.stringify(live));
    } catch {
      // Private mode or a full disk: the waiting screen stays plain next time.
    }
  }, [live]);

  const urls = art.sheets.map((s) => (s.file ? `${base}${s.file}?v=${art.stamp}` : "")).join("|");
  useEffect(() => {
    let on = true;
    for (const url of urls.split("|").filter(Boolean)) {
      const image = new Image();
      image.onload = () => on && setLoaded((was) => (was[url] ? was : { ...was, [url]: image }));
      image.src = url;
    }
    return () => void (on = false);
  }, [urls]);

  const find = useMemo<Find>(() => {
    const list = urls.split("|");
    return (name) => {
      const at = art.pics[name];
      const image = at && loaded[list[at[0]!] ?? ""];
      return image && at ? { image, x: at[1]!, y: at[2]!, w: at[3]!, h: at[4]! } : undefined;
    };
  }, [art, loaded, urls]);
  return <Pictures value={find}>{children}</Pictures>;
}

export const usePictures = () => useContext(Pictures);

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
