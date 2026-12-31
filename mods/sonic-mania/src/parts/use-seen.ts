import { readStored, writeStored } from "@mods/kit";
import { useEffect, useMemo } from "react";
import { readSeen, Seen } from "../logic/seen.ts";
import type { Act, Data } from "../logic/view.ts";

const KEY = "sonic-mania.seen";
/** Written at most this often: while running, something new is seen all the time. */
const WRITE_MS = 5000;

/** What the player saw of this act, now and in earlier games on this device. Undefined for an act without a size. */
export function useSeen(act: Act | undefined, at: Data<"at"> | undefined): Seen | undefined {
  const [key, width, height] = [act?.key, act?.width, act?.height];
  const seen = useMemo(() => (key && width && height ? new Seen(width, height, readStored(KEY, readSeen)?.[key]) : undefined), [key, width, height]);
  const keeper = useMemo(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const write = () => {
      clearTimeout(timer);
      if (timer !== undefined && key && seen) {
        const stored = readStored(KEY, readSeen);
        seen.add(stored?.[key]); // another page may have seen more meanwhile
        writeStored(KEY, { ...stored, [key]: seen.pack() });
      }
      timer = undefined;
    };
    return { write, soon: () => void (timer ??= setTimeout(write, WRITE_MS)) };
  }, [key, seen]);
  // while drawing, so that the map of this very message has it already; look() only ever adds
  if (seen && at && seen.look(at.x, at.y)) keeper.soon();
  useEffect(() => {
    window.addEventListener("pagehide", keeper.write);
    return () => {
      window.removeEventListener("pagehide", keeper.write);
      keeper.write();
    };
  }, [keeper]);
  return seen;
}
