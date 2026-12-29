import type { LinkState, TopicData } from "@mods/kit";
import { LONG_WAIT_S, useLinkWords } from "@mods/ui";
import { useEffect, useState } from "react";
import type { Art } from "../art/use-art.ts";
import { GAME, LOG, waitingWords } from "../logic/words.ts";
import { Icon } from "../parts/icon.tsx";
import type { protocol } from "../protocol.ts";

interface Props {
  art: Art;
  link: LinkState;
  hello: TopicData<typeof protocol, "hello"> | undefined;
  place: TopicData<typeof protocol, "place"> | undefined;
  onSetup(): void;
}

export function WaitingScreen({ art, link, hello, place, onSetup }: Props) {
  const starting = link === "connected" && !(hello && hello.stage >= 3);
  const words = useLinkWords(link, GAME, { log: LOG });
  const own = waitingWords(hello, place, useLong(starting));
  const { title, text } = words ?? own;
  return (
    <main className="absolute inset-0 grid place-content-center justify-items-center gap-4 p-8 text-center">
      <div className="relative mb-4 h-[84px] w-[84px]">
        <div className="marker !left-[10px] !top-[10px]" />
        <Icon art={art} texture="worldMapPlayerMarker" glyph="ori" className="relative h-[84px] w-[84px]" />
      </div>
      <h1 className="name shade">{title}</h1>
      <p className="shade max-w-[380px] text-[18px] leading-snug text-muted">{text}</p>
      {hello && (
        <button type="button" onClick={onSetup} className="shade min-h-touch px-4 font-extrabold text-accent">
          Setup
        </button>
      )}
    </main>
  );
}

/** Whether something has been going on for too long, counted anew each time it begins. */
function useLong(going: boolean): boolean {
  const [long, setLong] = useState(false);
  useEffect(() => {
    if (!going) return;
    const timer = setTimeout(() => setLong(true), LONG_WAIT_S * 1000);
    return () => {
      clearTimeout(timer);
      setLong(false);
    };
  }, [going]);
  return long;
}
