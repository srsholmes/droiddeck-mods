import { useEffect, useState } from "react";
import { readBundle, type Parts } from "./bundle.ts";
import { readAct, type Ground } from "./ground.ts";
import { readPieces, type Piece } from "./pieces.ts";

/** none: there is no such file to read. */
export type FileState = "none" | "reading" | "ready" | "failed";
interface Result<T> {
  state: FileState;
  value?: T;
}
const TRIES = 6;
const AGAIN_MS = 500;

async function load<T>(path: string, number: number, read: (parts: Parts) => T | Promise<T>, signal: AbortSignal): Promise<T> {
  if (!window.droiddeck.info.gameFiles) throw new Error("DroidDeck lets the page read no files");
  let why: unknown;
  for (let i = 0; i < TRIES && !signal.aborted; i++) {
    if (i) await new Promise((r) => setTimeout(r, AGAIN_MS));
    try {
      const answer = await fetch(`${window.droiddeck.gameFileUrl(path)}?v=${number}`, { cache: "no-store", signal });
      if (!answer.ok) throw new Error(`${path}: ${answer.status}`);
      const parts = readBundle(new Uint8Array(await answer.arrayBuffer()), number);
      if (parts) return await read(parts);
      why = new Error(`${path} is another one`);
    } catch (e) {
      why = e;
    }
  }
  throw why;
}

/** One of the helper's files, read when its number changes. The old one is let go at once: it would be of another act. */
function useFile<T>(path: string, number: number | undefined, read: (parts: Parts) => T | Promise<T>): Result<T> {
  const [now, set] = useState<{ number: number; result: Result<T> }>();
  useEffect(() => {
    if (number === undefined) return;
    const stop = new AbortController();
    const done = (result: Result<T>) => !stop.signal.aborted && set({ number, result });
    load(path, number, read, stop.signal).then(
      (value) => done({ state: "ready", value }),
      () => done({ state: "failed" }),
    );
    return () => stop.abort();
  }, [path, number, read]);
  if (number === undefined) return { state: "none" };
  return now?.number === number ? now.result : { state: "reading" };
}

export const useGround = (number: number | undefined): Result<Ground> => useFile("SMDS/act.bin", number, readAct);
export const usePieces = (number: number | undefined): Result<Map<string, Piece>> => useFile("SMDS/art.bin", number, readPieces);
