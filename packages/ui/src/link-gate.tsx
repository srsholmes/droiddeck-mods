import type { LinkState } from "@mods/kit";
import { useOtherVersion } from "@mods/kit/react";
import type { ReactNode } from "react";
import { SilenceNote, useLinkWords } from "./link-state.tsx";
import type { LinkFacts } from "./link-words.ts";
import { Notice } from "./notice.tsx";

interface Props extends Pick<LinkFacts, "start" | "log"> {
  link: LinkState;
  game: string;
  children: ReactNode;
}

/** Shows the connection's own screens until the game is talking, and dims old data when it stops. */
export function LinkGate({ link, game, start, log, children }: Props) {
  if (link !== "connected" && link !== "stale") return <LinkNotice {...{ link, game, start, log }} />;
  return (
    <Talking link={link} game={game}>
      {children}
    </Talking>
  );
}

function LinkNotice({ link, game, start, log }: Omit<Props, "children">) {
  const words = useLinkWords(link, game, { start, log });
  return words && <Notice title={words.title} text={words.text} />;
}

function Talking({ link, game, children }: Omit<Props, "start" | "log">) {
  const otherVersion = useOtherVersion();
  if (otherVersion) return <LinkNotice link={link} game={game} />;
  const quiet = link === "stale";
  return (
    <div className="relative h-full">
      <div className={`h-full ${quiet ? "opacity-40" : ""}`}>{children}</div>
      <SilenceNote link={link} className="absolute left-0 top-1/2 z-20 -translate-y-1/2 border-y-2 border-accent bg-ground px-5 py-3 font-display text-2xl" />
    </div>
  );
}
