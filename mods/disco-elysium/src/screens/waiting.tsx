import type { LinkState, TopicData } from "@mods/kit";
import { LONG_WAIT_S, useLinkWords } from "@mods/ui";
import { useEffect, useState } from "react";
import { usePicture } from "../art/library.ts";
import { GAME, LOG, waitingWords } from "../logic/words.ts";
import type { protocol } from "../protocol.ts";

interface Props {
  link: LinkState;
  hello: TopicData<typeof protocol, "hello"> | undefined;
  now: TopicData<typeof protocol, "now"> | undefined;
  onSetup(): void;
}

export function WaitingScreen({ link, hello, now, onSetup }: Props) {
  const starting = link === "connected" && !(hello && hello.stage >= 3);
  const words = useLinkWords(link, GAME, { log: LOG });
  const own = waitingWords(hello, now, useLong(starting));
  const { title, text } = words ?? own;
  const figure = usePicture("figure");
  return (
    <main
      className={`shade relative grid min-h-0 flex-1 place-content-center gap-3 p-8 ${figure ? "figure pr-[46%] portrait:content-end portrait:pr-8" : "justify-items-center text-center"}`}
    >
      {figure && <img src={figure} alt="" />}
      <h1 className="label relative text-[38px]">{title}</h1>
      <p className="relative max-w-[380px] text-[17px] text-muted">{text}</p>
      {hello && (
        <button
          type="button"
          onClick={onSetup}
          className={`${figure ? "justify-self-start" : ""} label relative min-h-touch min-w-touch text-[20px] text-accent`}
        >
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
