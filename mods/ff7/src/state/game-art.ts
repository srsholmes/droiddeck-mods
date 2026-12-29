import { useEffect, useState } from "react";
import { useGameFile } from "../companion.ts";
import { fromLgp, readNames, readTex, type Names, type Picture } from "../logic/archive.ts";
import { Bytes } from "../logic/bytes.ts";
import { cutOut } from "../logic/portrait.ts";

const TRY_AGAIN_MS = 5000;
const TRIES = 4;

/** Reads one of the game's files once, and a few times more when it does not come. A string is the reason it failed. */
function useParsed<T>(path: string | undefined, parse: (b: Bytes) => T): T | string | undefined {
  const url = useGameFile(path ?? "");
  const [result, setResult] = useState<T | string>();
  useEffect(() => {
    if (!path) return;
    let gone = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const why = (e: unknown) => (e instanceof Error ? e.message : `${path} could not be read`);
    const load = async (left: number) => {
      let data: ArrayBuffer;
      try {
        const r = await fetch(url);
        if (!r.ok) throw new Error(`${path} was not found`);
        data = await r.arrayBuffer();
      } catch (e) {
        if (gone) return;
        setResult(why(e));
        if (left > 1) timer = setTimeout(() => void load(left - 1), TRY_AGAIN_MS);
        return;
      }
      if (gone) return;
      let parsed: T | string;
      try {
        parsed = parse(new Bytes(new Uint8Array(data)));
      } catch (e) {
        parsed = why(e); // the same file would fail again
      }
      setResult(() => parsed);
    };
    void load(TRIES);
    return () => {
      gone = true;
      clearTimeout(timer);
    };
  }, [path, url, parse]);
  return result;
}

export const useNames = (path: string | undefined): Names | string | undefined => useParsed(path, readNames);

/** File names of the faces in menu_us.lgp, by character number. */
const FACES = ["cloud", "barre", "tifa", "earith", "red", "yufi", "ketc", "bins", "cido"];

function readFaces(menu: Bytes): (string | undefined)[] {
  return FACES.map((name) => {
    try {
      const file = fromLgp(menu, `${name}.tex`);
      return file && toUrl(cutOut(readTex(file)));
    } catch {
      return undefined; // one broken face must not lose the others
    }
  });
}

function toUrl(p: Picture): string {
  const canvas = document.createElement("canvas");
  canvas.width = p.width;
  canvas.height = p.height;
  canvas.getContext("2d")!.putImageData(new ImageData(p.pixels, p.width, p.height), 0, 0);
  return canvas.toDataURL();
}

/** Picture URLs of the faces, from the player's own menu file. */
export const useFaces = (path: string | undefined): (string | undefined)[] | string | undefined => useParsed(path, readFaces);
