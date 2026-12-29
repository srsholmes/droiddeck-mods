import type { LinkState } from "@mods/kit";
import { linkWords, useLinkWords } from "@mods/ui";
import type { Step } from "../logic/progress.ts";
import { TitleScreen } from "./title.tsx";

const GAME = "FINAL FANTASY VII";
const HOW = { start: "Start it on the top screen, with 7th Heaven.", log: "ff7/workingdir/ff7-companion.log" };

/** Nothing to show from the game: why, and how far it got. */
export function WaitingScreen({ link, steps, kept }: { link: LinkState; steps: Step[]; kept?: string }) {
  // connected without a hello yet is still waiting
  const words = useLinkWords(link, GAME, HOW) ?? linkWords("waiting", GAME, HOW)!;
  return <TitleScreen title={words.title} text={words.text} steps={steps} kept={kept} />;
}
