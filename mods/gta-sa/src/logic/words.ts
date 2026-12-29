import type { Road, Stage } from "@mods/gta-de";
import type { LinkState } from "@mods/kit";
import { linkWords, UNSUPPORTED } from "@mods/ui";

/** The road with the words every companion uses for a taken port, another version of the page, and an unknown game. */
export function worded(way: Road, link: LinkState, stage: Stage | undefined, otherVersion: boolean): Road {
  const words = linkWords(link, "", { otherVersion });
  if (words?.kind === "busy" || words?.kind === "other-version") return { ...way, title: words.title, text: words.text, live: false };
  if (link !== "connected" || stage?.at !== "unsupported") return way;
  return { ...way, title: UNSUPPORTED.title, text: `${UNSUPPORTED.text}${stage.why ? ` Reason: ${stage.why}.` : ""}` };
}
