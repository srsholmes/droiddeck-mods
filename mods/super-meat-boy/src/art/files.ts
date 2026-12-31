import { useEffect, useState } from "react";
import { findFiles } from "../logic/archive.ts";
import { readChapterFile } from "../logic/chapter-file.ts";
import { readSave, SAVE } from "../logic/save-file.ts";
import type { Facts, Progress } from "../logic/save.ts";
import { rangesOf } from "./ranges.ts";

const ARCHIVE = "gamedata.dat";
const FILES = ["Forest", "Hospital", "SaltFactory", "Hell", "Rapture", "DrFetus", "Bandage"].map((n) => `Levels/${n}.chapter`);
/** A failed reading is tried again, a few times: the game may be starting. */
const AGAIN_MS = 20_000;
const TRIES = 5;

export interface FactsState {
  state: "waiting" | "reading" | "ready" | "failed";
  facts?: Facts;
  why?: string;
}

async function readFacts(signal: AbortSignal): Promise<Facts> {
  const read = rangesOf(window.droiddeck.gameFileUrl(ARCHIVE), signal);
  const places = await findFiles(read, FILES);
  if (!places.size) throw new Error("no chapter files in gamedata.dat");
  const parts = await read([...places.values()]);
  const facts = new Map(parts.flatMap((p) => [...readChapterFile(new TextDecoder().decode(p))]));
  if (!facts.size) throw new Error("no levels in the chapter files");
  return facts;
}

/** Level names, A+ times and warp zones, read once from the player's own game while `on`. */
export function useFacts(on: boolean): FactsState {
  const [now, set] = useState<FactsState>({ state: "waiting" });
  const done = now.state === "ready";
  useEffect(() => {
    if (!on || done || !window.droiddeck.info.gameFiles) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const stop = new AbortController();
    let gone = false;
    const attempt = async (left: number) => {
      set({ state: "reading" });
      try {
        const facts = await readFacts(stop.signal);
        if (!gone) set({ state: "ready", facts });
      } catch (e) {
        if (gone) return;
        set({ state: "failed", why: e instanceof Error ? e.message : String(e) });
        if (left > 1) timer = setTimeout(() => void attempt(left - 1), AGAIN_MS);
      }
    };
    void attempt(TRIES);
    return () => {
      gone = true;
      stop.abort();
      clearTimeout(timer);
    };
  }, [on, done]);
  return now;
}

const SAVE_MS = 10_000;
/** The player's save file, looked at again now and then while `on`. A half-written one is passed over. */
export function useSaveFile(on: boolean): Progress | undefined {
  const [save, set] = useState<Progress>();
  useEffect(() => {
    if (!on || !window.droiddeck.info.gameFiles) return;
    let gone = false;
    const look = async () => {
      try {
        const found = readSave(await window.droiddeck.readGameFile(SAVE));
        if (found && !gone) set(found);
      } catch {
        // no save yet
      }
    };
    void look();
    const timer = setInterval(() => void look(), SAVE_MS);
    return () => {
      gone = true;
      clearInterval(timer);
    };
  }, [on]);
  return on ? save : undefined;
}
