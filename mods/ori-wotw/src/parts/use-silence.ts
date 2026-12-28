import type { LinkState } from "@mods/kit";
import { useEffect, useState } from "react";
import { clock } from "../logic/words.ts";

/** "No signal for 1:05" while the game says nothing, else nothing. */
export function useSilence(link: LinkState): string | undefined {
  const [seconds, setSeconds] = useState(6); // what it takes for the link to count as silent
  useEffect(() => {
    if (link !== "stale") return;
    const since = Date.now() - 6000;
    const timer = setInterval(() => setSeconds(Math.round((Date.now() - since) / 1000)), 1000);
    return () => {
      clearInterval(timer);
      setSeconds(6);
    };
  }, [link]);
  return link === "stale" ? `No signal for ${clock(seconds)}` : undefined;
}
