import type { LinkState } from "@mods/kit";
import { SilenceNote } from "@mods/ui";
import type { ReactNode } from "react";
import { usePainting } from "../art/library.ts";
import { Corridor } from "./sketch.tsx";

interface Props {
  /** Whose painting is behind it. Without a chapter it is the first one's: where every story starts, so it gives nothing away. */
  chapter?: number;
  /** Out of focus, so that numbers in front of it read well. */
  soft?: boolean;
  danger?: boolean;
  /** Says so on top when the game went quiet. Left out where quiet is meant. */
  link?: LinkState;
  children: ReactNode;
}

/** The game's painting of the chapter, or our own drawing of a corridor, with the light turned down where text stands. */
export function Stage({ chapter = 1, soft, danger, link, children }: Props) {
  const painting = usePainting(chapter);
  return (
    <div className="relative isolate h-full overflow-hidden" data-clip>
      <div className={`absolute -z-20 ${soft ? "-inset-4 brightness-[1.15] saturate-[1.25] blur-[5px]" : "inset-0"}`}>
        {painting ? <img src={painting} alt="" className="h-full w-full object-cover" /> : <Corridor xen={chapter >= 15} />}
      </div>
      <div className={`absolute inset-0 -z-10 ${soft ? "shade-soft" : "shade"}`} />
      {danger && <div className="absolute inset-0 -z-10 bg-[radial-gradient(75%_75%_at_50%_45%,transparent_35%,rgb(200_20_0/0.6))]" />}
      {children}
      {link && <SilenceNote link={link} className="absolute right-0 top-0 z-10 rounded-bl-lg bg-black/85 px-4 py-1 text-[1.1rem] text-danger" />}
    </div>
  );
}
