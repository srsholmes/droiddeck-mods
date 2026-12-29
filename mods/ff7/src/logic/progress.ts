import type { LinkState, TopicData } from "@mods/kit";
import type { protocol } from "../protocol.ts";

export interface Step {
  label: string;
  state: "done" | "now" | "later" | "failed";
  /** What was found, or what to do. */
  note?: string;
}

export interface Seen {
  link: LinkState;
  hello?: TopicData<typeof protocol, "hello">;
  mode?: TopicData<typeof protocol, "mode">;
  hasParty: boolean;
  /** undefined: not tried yet. */
  painting?: "ok" | string;
  names?: "ok" | string;
}

/** How far this start got, in the order things happen. The first step that is not done is where to look. */
export function progress(s: Seen): Step[] {
  const linked = s.link === "connected" || s.link === "stale";
  const known = linked && s.hello?.supported === true;
  const step = (label: string, done: boolean, ready: boolean, note?: string, failed = false): Step => ({
    label,
    state: failed ? "failed" : done ? "done" : ready ? "now" : "later",
    note,
  });
  return [
    step("Page open", true, true),
    step(
      "Game connected",
      linked && !!s.hello,
      true,
      linked && s.hello ? `helper ${s.hello.helper}` : s.link === "port_busy" ? "another companion uses the port" : "only the 7th Heaven start works",
      s.link === "port_busy",
    ),
    step(
      "Game version known",
      known,
      linked,
      s.hello && `${s.hello.supported ? "1.02 US" : "not supported"}, ${s.hello.checks} of ${s.hello.checksOf} checks`,
      s.hello?.supported === false,
    ),
    step("Save loaded", known && s.hasParty, known, known && !s.hasParty ? (s.mode ? "load one, or start a new game" : undefined) : undefined),
    step(
      "Painting",
      s.painting === "ok",
      known && s.hasParty,
      s.painting === "ok" || !s.painting ? undefined : s.painting,
      !!s.painting && s.painting !== "ok",
    ),
    step("Names from the game's files", s.names === "ok", linked, s.names === "ok" || !s.names ? undefined : s.names, !!s.names && s.names !== "ok"),
  ];
}
