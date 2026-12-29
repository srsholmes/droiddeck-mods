import type { Status } from "../protocol.ts";
import { Quiet } from "../parts/desk.tsx";

/** Connected, but there is nothing to show right now: why, in one calm message. */
export type Rest = "off" | "reading" | "no-pursuits" | "no-fish";
const WORDS: Record<Rest, [title: string, text: string]> = {
  off: ["Not in this version", "The mod could not read this from your version of the game. Setup has the details."],
  reading: ["One moment", "Unrolling the papers."],
  "no-pursuits": ["No pursuits yet", "They are written down here as people ask things of you."],
  "no-fish": ["Blank pages", "Every fish you catch gets a page of its own."],
};

export function RestingScreen({ stage, why = "reading" }: { stage: Status["stage"] | undefined; why?: Rest }) {
  if (!stage) return <Quiet title="DREDGE" text="Connected. Waiting for the first news." />;
  if (stage === "stopped") return <Quiet title="The mod has stopped" text="The game goes on without it. Setup says what went wrong." />;
  if (stage === "title") return <Quiet title="In the harbour" text="Connected. Open a save to put to sea." />;
  return <Quiet title={WORDS[why][0]} text={WORDS[why][1]} />;
}
