import { createContext, useContext, useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { useGameFile, useTopic } from "./companion.ts";
import { whenReal } from "./logic/picture.ts";
import { FOLDER } from "./logic/setup.ts";
import type { Art } from "./protocol.ts";

const REMEMBER = "ff9.art";
const none: Art = { version: 0, ready: [], total: 0, done: false, sheets: [] };

/** The list from the last game, so the waiting screen has its painting before the game speaks. */
function remembered(): Art {
  try {
    return JSON.parse(localStorage.getItem(REMEMBER) ?? "") as Art;
  } catch {
    return none;
  }
}

const Pictures = createContext<{ art: Art; base: string; live: boolean }>({ art: none, base: "", live: false });

export function ArtProvider({ children }: { children: ReactNode }) {
  const live = useTopic("art");
  const base = useGameFile(`${FOLDER}/art/`);
  useEffect(() => {
    if (!live?.done) return;
    try {
      localStorage.setItem(REMEMBER, JSON.stringify(live));
    } catch {
      // Private mode or a full disk: the waiting screen stays plain next time.
    }
  }, [live]);
  return <Pictures value={{ art: live ?? remembered(), base, live: live !== undefined }}>{children}</Pictures>;
}

/**
 * Address of a picture, or undefined until the game has copied it. A remembered one is looked at first:
 * installing the companion again puts the empty files back.
 */
export function usePicture(file: string): string | undefined {
  const { art, base, live } = useContext(Pictures);
  const [real, setReal] = useState<string>();
  const address = art.ready.includes(file) ? base + file + (art.stamp ? `?v=${art.stamp}` : "") : undefined;
  useEffect(() => (live || !address ? undefined : whenReal(address, () => setReal(address))), [live, address]);
  return live || real === address ? address : undefined;
}

/** One small picture out of a sheet, as a background that fills its box. */
export function useCell(file: string, name: string | undefined): { style: CSSProperties; ratio: number } | undefined {
  const { art } = useContext(Pictures);
  const url = usePicture(file);
  const sheet = art.sheets.find((s) => s.file === file);
  const at = name === undefined ? -1 : (sheet?.names.indexOf(name) ?? -1);
  if (!url || !sheet || at < 0) return undefined;
  const part = (n: number, of: number) => (of > 1 ? `${(n / (of - 1)) * 100}%` : "0");
  return {
    ratio: sheet.cellWidth / sheet.cellHeight,
    style: {
      backgroundImage: `url("${url}")`,
      backgroundSize: `${sheet.columns * 100}% ${sheet.rows * 100}%`,
      backgroundPosition: `${part(at % sheet.columns, sheet.columns)} ${part(Math.floor(at / sheet.columns), sheet.rows)}`,
    },
  };
}
