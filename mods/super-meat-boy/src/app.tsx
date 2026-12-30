import { SilenceNote, UNSUPPORTED, useLinkWords } from "@mods/ui";
import { useState } from "react";
import { useFacts, useSaveFile } from "./art/files.ts";
import { useLink, useTopic } from "./companion.ts";
import { DARK, samePlace, type Place } from "./logic/levels.ts";
import { gaveUp, inLevel, placeOf, resultHere } from "./logic/view.ts";
import { fromSave, GAME, LOG, NO_SAVE, STOPPED } from "./logic/words.ts";
import { Paints } from "./parts/icons.tsx";
import { Nav, type Page } from "./parts/nav.tsx";
import { Scene } from "./parts/scene.tsx";
import { ChaptersScreen } from "./screens/chapters.tsx";
import { LevelScreen } from "./screens/level.tsx";
import { LevelsScreen } from "./screens/levels.tsx";
import { Message } from "./screens/message.tsx";
import { SetupScreen } from "./screens/setup.tsx";
import { change, useSettings } from "./settings.ts";

/** Which screen shows when: the level while in one, else the levels of the chapter the game is at, else all chapters. */
export function App() {
  const link = useLink();
  const words = useLinkWords(link, GAME, { log: LOG });
  const [hello, steps, status, told, result, live] = [
    useTopic("hello"),
    useTopic("steps"),
    useTopic("status"),
    useTopic("place"),
    useTopic("result"),
    useTopic("progress"),
  ];
  const place = placeOf(told);
  const { hints } = useSettings();
  const linked = link === "connected" || link === "stale";
  const facts = useFacts(linked);
  const stage = status?.stage;
  const quitReading = linked && gaveUp(stage);
  const saved = useSaveFile(quitReading);
  const progress = quitReading ? saved : live;

  const [page, setPage] = useState<Page>("now");
  /** The chapter and world looked at by a tap; the game's own place when there is none. */
  const [browsed, browse] = useState<{ chapter: number; world: number }>();
  /** Counts taps on the tabs, so that each starts the levels without a pad picked by hand. */
  const [taps, setTaps] = useState(0);
  // Coming into a level brings it up, and a new pick in the game takes the page back to where the game is.
  const [was, setWas] = useState<{ place: Place | undefined; playing: boolean }>({ place: undefined, playing: false });
  const playing = inLevel(stage) && place !== undefined;
  if (playing !== was.playing || (place && !samePlace(place, was.place))) {
    setWas({ place: place ?? was.place, playing });
    if (playing !== was.playing || (place && !samePlace(place, was.place))) browse(undefined);
    if (playing && !was.playing && page === "chapters") setPage("now");
  }
  const go = (next: Page) => {
    browse(undefined);
    setTaps((n) => n + 1);
    setPage(next);
  };

  const at = page === "setup" ? undefined : (browsed ?? (page === "now" && place && !playing ? place : undefined));
  const land = at ?? place ?? was.place;
  const message =
    words && words.kind !== "quiet"
      ? words
      : progress || (playing && page === "now")
        ? undefined
        : stage === "unsupported"
          ? UNSUPPORTED
          : stage === "stopped"
            ? STOPPED
            : NO_SAVE;

  const screen = () => {
    if (page === "setup")
      return (
        <SetupScreen
          link={link}
          hello={linked ? hello : undefined}
          steps={linked ? steps : undefined}
          status={linked ? status : undefined}
          facts={facts}
          hints={hints}
          onHints={(on) => change({ hints: on })}
        />
      );
    if (message) return <Message {...message} />;
    if (page === "now" && !browsed && playing) return <LevelScreen place={place} result={resultHere(result, place)} progress={progress} facts={facts.facts} />;
    if (!progress) return <Message {...NO_SAVE} />;
    if (at)
      return (
        <LevelsScreen
          key={`${at.chapter}-${at.world}-${taps}`}
          {...at}
          here={playing ? undefined : place}
          progress={progress}
          facts={facts.facts}
          hints={hints}
          onWorld={(world) => browse({ chapter: at.chapter, world })}
        />
      );
    return <ChaptersScreen progress={progress} facts={facts.facts} onOpen={(chapter) => browse({ chapter, world: 0 })} />;
  };
  return (
    <div className={`land-${land?.chapter ?? 1} ${land?.world === DARK ? "night" : ""} relative flex h-full flex-col overflow-hidden`}>
      <Paints />
      <Scene chapter={land?.chapter ?? 1} dark={land?.world === DARK} />
      <div className={`relative flex min-h-0 flex-1 flex-col ${link === "stale" && page !== "setup" ? "opacity-40" : ""}`}>{screen()}</div>
      {quitReading && progress && page !== "setup" && (
        <p className="shade relative mx-2 mb-1 shrink-0 px-2 py-1 text-center text-[16px] leading-tight">{fromSave(stage)}</p>
      )}
      {link === "stale" && page !== "setup" && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <SilenceNote link={link} className="shade px-5 py-3 text-[26px]" />
        </div>
      )}
      <Nav page={page} onChange={go} />
    </div>
  );
}
