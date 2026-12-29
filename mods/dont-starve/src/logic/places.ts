import type { Hello, Time } from "../protocol.ts";

/**
 * Parts that should not show on top, but the game still draws: this version of the game lacks something, or the mod is older than the page.
 * Under the ground the clock is the game's own business: it has none there.
 */
export function stillAbove<P extends string>(asked: readonly P[], hello: Hello, time: Time | undefined): P[] {
  const under = time?.place === "caves" || time?.place === "ruins";
  return asked.filter((part) => !hello.hidden?.includes(part) && !(part === "clock" && under));
}
