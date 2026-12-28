import { useEffect, useState } from "react";

/** The game tries again within 1 to 5 seconds: a shorter silence is a dropped line, a longer one a closed game. */
export const GONE_MS = 10_000;

/** Calls back once the game has been silent for so long that it is closed, not just reconnecting. Returns the way to stop. */
export function whenGone(then: () => void): () => void {
  const timer = setTimeout(then, GONE_MS);
  return () => clearTimeout(timer);
}

/** Whether the game was closed: the page goes back to waiting instead of showing an old fight. */
export function useGone(waiting: boolean): boolean {
  const [gone, setGone] = useState(false);
  useEffect(() => {
    setGone(false);
    return waiting ? whenGone(() => setGone(true)) : undefined;
  }, [waiting]);
  return waiting && gone;
}
