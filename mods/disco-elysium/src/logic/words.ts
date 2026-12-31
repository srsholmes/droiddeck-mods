import type { TopicData } from "@mods/kit";
import type { LinkWords } from "@mods/ui";
import type { protocol } from "../protocol.ts";

type Hello = TopicData<typeof protocol, "hello">;
type Now = TopicData<typeof protocol, "now">;

export const GAME = "Disco Elysium";
export const LOG = "disco-elysium-companion.log";

const two = (n: number) => String(n).padStart(2, "0");
/** 1307 as "21:47". */
export const timeOfDay = (minutes: number) => `${two(Math.floor(minutes / 60) % 24)}:${two(Math.floor(minutes) % 60)}`;
/** 135 as "2 h 15 min". */
export function duration(minutes: number): string {
  const all = Math.max(0, Math.ceil(minutes));
  const hours = Math.floor(all / 60);
  return [hours > 0 && `${hours} h`, (all % 60 > 0 || hours === 0) && `${all % 60} min`].filter(Boolean).join(" ");
}
/** Cents as the game writes money: 1240 is "12.40". */
export const money = (cents: number) => `${cents < 0 ? "-" : ""}${Math.floor(Math.abs(cents) / 100)}.${two(Math.abs(cents) % 100)}`;
/** The game marks a stressed word as *word*. */
export const plain = (text: string) => text.replace(/\*([^*\n]+)\*/g, "$1");
export const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "0");

/** What to say when the game talks but no save is open. `long`: it has been like this for two minutes. */
export function waitingWords(hello: Hello | undefined, now: Now | undefined, long: boolean): Pick<LinkWords, "title" | "text"> {
  if (hello?.brake)
    return { title: "Reading is switched off", text: `The game closed early three times in a row. Empty ${LOG} in the game's folder to try again.` };
  if (!hello || hello.stage < 3)
    return {
      title: `Waiting for ${GAME}`,
      text: long ? `The game is running, but nothing can be read from it. ${LOG} in the game's folder says why.` : "The game is starting.",
    };
  // Also while a save that was picked during play is loading, which looks the same from here.
  if (now?.doing === "menu") return { title: "No case open", text: "It opens here as soon as a save has loaded." };
  return { title: "One moment", text: "The case opens as soon as the save is loaded." };
}

/** The game side has stopped reading this for good, so what the page still has of it may be old. */
export const gaveUp = (hello: Hello | undefined, topic: keyof (typeof protocol)["topics"]) => hello?.off.includes(`${topic}: it kept failing`) ?? false;

/** Why a part of the page has nothing current to show, or undefined when it does or will soon. */
export function whyNot(hello: Hello | undefined, topic: keyof (typeof protocol)["topics"], data: unknown): { title: string; text: string } | undefined {
  if (gaveUp(hello, topic)) return { title: "Not read any more", text: "Reading this kept failing. Setup names the log file that says why." };
  if (!data && hello?.off.some((o) => o.startsWith(`${topic}: `)))
    return { title: "Can't be read in this version", text: "The game itself is fine. Setup says what is missing." };
  return undefined;
}

/**
 * What to show as the state of the game. While something loads during play, that is the last state, dimmed on the page:
 * the save is only known to be another one when it is there.
 */
export function shownNow(now: Now | undefined, before: Now | undefined, read: boolean): { now: Now | undefined; loading: boolean } {
  if (now?.doing === "loading" && read && before?.doing === "play" && before.save === now.save) return { now: before, loading: true };
  return { now, loading: false };
}

/** A topic only while it is about the save that is open now. */
export const ofThisSave = <T extends { save: number }>(topic: T | undefined, now: Now | undefined) => (topic && topic.save === now?.save ? topic : undefined);
