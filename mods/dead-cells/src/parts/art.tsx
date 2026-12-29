import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useGameFile, useTopic } from "../companion.ts";

export interface Art {
  /** Cut out of ui.png. Undefined without art. */
  sprite(name: string): string | undefined;
  /** A 24 px item icon, by column and row. */
  icon(at: readonly [number, number] | undefined): string | undefined;
  backdrop(id: string | undefined): string | undefined;
}

const ArtContext = createContext<Art>({ sprite: () => undefined, icon: () => undefined, backdrop: () => undefined });
export const useArt = () => useContext(ArtContext);

const ICON = 24;

/** The game's own pictures, read from the player's install once the mod has put them in place. */
export function ArtProvider({ children }: { children: ReactNode }) {
  const art = useTopic("art");
  const dir = art?.ready ? art.dir : undefined;
  const root = useGameFile(dir ?? "");
  const ui = useImage(dir && `${root}/ui.png`);
  const cards = useImage(dir && `${root}/cardIcons.png`);
  const sprites = art?.sprites;
  const value = useMemo<Art>(() => {
    const cut = cutter();
    return {
      sprite: (name) => ui && sprites?.[name] && cut(ui, sprites[name]),
      icon: (at) => cards && at && cut(cards, [at[0] * ICON, at[1] * ICON, ICON, ICON]),
      backdrop: (id) => (dir && id ? `${root}/loading/${encodeURIComponent(id)}.png` : undefined),
    };
  }, [ui, cards, sprites, dir, root]);
  const frame = value.sprite("boxValidation");
  const slot = value.sprite("skillBgA");
  return (
    <ArtContext value={value}>
      <div
        className={`h-full ${frame && slot ? "painted" : ""}`}
        style={{ "--frame": frame && `url(${frame})`, "--slot": slot && `url(${slot})` } as React.CSSProperties}
      >
        {children}
      </div>
    </ArtContext>
  );
}

/** Undefined until loaded, and when it cannot be. */
function useImage(url: string | undefined): HTMLImageElement | undefined {
  const [image, setImage] = useState<HTMLImageElement>();
  useEffect(() => {
    setImage(undefined);
    if (!url) return;
    let current = true;
    const loading = new Image();
    loading.onload = () => current && setImage(loading);
    loading.src = url;
    return () => {
      current = false;
    };
  }, [url]);
  return image;
}

/** Cuts pieces out of a sheet, each once. */
function cutter() {
  const done = new Map<string, string>();
  return (sheet: HTMLImageElement, [x, y, w, h]: readonly [number, number, number, number]): string => {
    const key = `${sheet.src} ${x} ${y} ${w} ${h}`;
    let url = done.get(key);
    if (url === undefined) {
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      canvas.getContext("2d")?.drawImage(sheet, x, y, w, h, 0, 0, w, h);
      done.set(key, (url = canvas.toDataURL()));
    }
    return url;
  };
}
