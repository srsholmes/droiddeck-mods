import { usePiece } from "@mods/art/react";
import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { createArt, type Picture } from "../art/store.ts";
import { useGameFile, useTopic } from "../companion.ts";

const art = createArt();
const { shelf } = art;
export const useTables = () => useSyncExternalStore(shelf.subscribe, art.tables);
/** How far the first load got. A few monsters have no picture that can be used: that is no failure of the whole. */
export function useArtState(): "waiting" | "ok" | "failed" {
  const failed = useSyncExternalStore(shelf.subscribe, shelf.failures);
  const loaded = useSyncExternalStore(shelf.subscribe, art.loaded);
  return failed.some((what) => !what.startsWith("monster:")) ? "failed" : loaded ? "ok" : "waiting";
}

/** Hands the finished cache files to the loader and the game's windows to the style sheet. Render once. */
export function ArtLoader() {
  const files = useTopic("art")?.ready;
  const core = useGameFile("CTDS/cache/core.bin");
  const [window, chosen] = [usePicture("window")?.src, usePicture("chosen")?.src];
  useEffect(() => {
    if (files) art.offer(files, (name) => core.replace("core.bin", `${name}.bin`));
  }, [files, core]);
  useEffect(() => {
    if (!window || !chosen) return;
    const { style, classList } = document.documentElement;
    style.setProperty("--window", `url("${window}")`);
    style.setProperty("--chosen", `url("${chosen}")`);
    classList.add("has-windows");
  }, [window, chosen]);
  return null;
}

/** One of the game's pictures, once there is one. */
export const usePicture = (name: string | undefined): Picture | undefined => usePiece(shelf, name);

/** Pixel art at a whole number of screen pixels a pixel, as large as the box allows (CSS px), so it stays crisp. */
export function Pixels({ name, max, className = "" }: { name: string; max: readonly [w: number, h: number]; className?: string }) {
  const p = usePicture(name);
  if (!p) return null;
  const dpr = window.devicePixelRatio || 1;
  const n = Math.max(1, Math.floor(Math.min((max[0] * dpr) / p.width, (max[1] * dpr) / p.height)));
  return <img src={p.src} alt="" draggable={false} className={`pixels ${className}`} style={{ width: (p.width * n) / dpr, height: (p.height * n) / dpr }} />;
}

/** A portrait in a frame; the first letter until the picture is there. */
export function Face({ hero, name, size = 62 }: { hero: number; name: string; size?: number }) {
  const p = usePicture(`face:${hero}`);
  return (
    <span className="face" style={{ width: size, height: (size * 88) / 96 }}>
      {p ? <img src={p.src} alt="" draggable={false} className="pixels h-full w-full" /> : <b className="title text-[28px]">{name[0]}</b>}
    </span>
  );
}

/* written out in the order of ELEMENTS: the style sheet only keeps classes it finds as whole words */
const DROPS = ["element-lightning", "element-shadow", "element-water", "element-fire"];
/** The game's sign for an element; a coloured drop until it is there. The word always stands beside it. */
export function ElementIcon({ element, size = 28 }: { element: number; size?: number }) {
  const p = usePicture(`element:${element}`);
  if (p) return <img src={p.src} alt="" draggable={false} className="pixels sign shrink-0" style={{ width: size, height: size }} />;
  return <i className={`element-dot ${DROPS[element]}`} style={{ width: size * 0.6, height: size * 0.6 }} />;
}

/** One of the game's steel windows. Brass: do this. */
export function Window({ look = "", className = "", children }: { look?: "" | "brass"; className?: string; children: ReactNode }) {
  return <div className={`window ${look} ${className}`}>{children}</div>;
}
