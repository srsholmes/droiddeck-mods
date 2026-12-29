import type { Chapter, Found, Now, Status } from "../protocol.ts";
import type { Berry } from "./berries.ts";

interface Heard {
  status?: Status | undefined;
  chapter?: Chapter | undefined;
  found?: Found | undefined;
  now?: Now | undefined;
}

/**
 * What of the last messages is true now. Topics arrive one by one and stay until the next, so after a change of chapter the old
 * `found` and `now` are still there; and a part that is off leaves its last message behind for good.
 */
export function live({ status, chapter: topic, found, now }: Heard) {
  const off = (part: string) => status?.parts[part] === "off";
  const chapter = status?.stage === "playing" && !off("chapter") ? topic : undefined;
  const here = (at: { chapter: number; side: number }) => at.chapter === chapter?.id && at.side === chapter.side;
  const mine = found && here(found) ? found : undefined;
  return {
    stopped: status?.stage === "stopped",
    chapter,
    found: off("found") ? undefined : mine,
    /** The last list of this chapter, also when that part went off since: a room you were in stays seen. */
    visited: mine,
    now: now && here(now) && !off("now") ? now : undefined,
    /** The game no longer tells where you are. */
    lost: off("now"),
  };
}

export interface Pin {
  chapter: Chapter;
  berry: Berry;
}
/** A berry to show, as long as you are in its chapter. */
export const pinned = (pin: Pin | undefined, chapter: Chapter | undefined) =>
  pin && chapter && pin.chapter.id === chapter.id && pin.chapter.side === chapter.side ? pin.berry : undefined;
