import { STALE_MS, type LinkState } from "@mods/kit";
import { useOtherVersion } from "@mods/kit/react";
import { useEffect, useState } from "react";
import { clock, linkWords, type LinkFacts, type LinkWords } from "./link-words.ts";

/**
 * How long the link has been in this state. Counts only while something is wrong, and then draws the component again every
 * second, so call it in a small one. The clock is read each time: a page that was asleep does not lose the minutes.
 */
export function useSecondsIn(link: LinkState): number {
  const [entered, enter] = useState(() => ({ link, at: Date.now() }));
  if (entered.link !== link) enter({ link, at: Date.now() });
  const [now, tick] = useState(entered.at);
  useEffect(() => {
    if (link === "connected") return;
    const timer = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [link]);
  const before = link === "stale" ? STALE_MS : 0; // it had been quiet this long when the link was called stale
  return Math.round((Math.max(0, now - entered.at) + before) / 1000);
}

/** Seconds since the last line while the link is stale, otherwise undefined. */
export function useSilence(link: LinkState): number | undefined {
  const seconds = useSecondsIn(link);
  return link === "stale" ? seconds : undefined;
}

/** linkWords() with the time and the protocol version filled in. For a mod that draws its own waiting screen. */
export function useLinkWords(link: LinkState, game: string, facts: Pick<LinkFacts, "start" | "log"> = {}): LinkWords | undefined {
  return linkWords(link, game, { ...facts, seconds: useSecondsIn(link), otherVersion: useOtherVersion() });
}

/** "No signal for 1:05" while the link is stale, otherwise nothing. The mod gives the look and dims the screen behind it. */
export function SilenceNote({ link, className }: { link: LinkState; className?: string }) {
  const seconds = useSilence(link);
  if (seconds === undefined) return null;
  return <p className={className}>No signal for {clock(seconds)}</p>;
}
