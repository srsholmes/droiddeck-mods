import { SilenceNote, UNSUPPORTED, useLinkWords } from "@mods/ui";
import { useEffect, useMemo, useState } from "react";
import { useArt, usePicture } from "./art/files.ts";
import { PLAIN } from "./art/paint-map.ts";
import { wallFor, wallStyle } from "./art/walls.ts";
import { useLink, useTopic } from "./companion.ts";
import { roomColours, type Colour } from "./logic/colours.ts";
import { nameOf, readNames, remember } from "./logic/names.ts";
import { deathsIn, roomNumber, sameRoom, type Room } from "./logic/ship-map.ts";
import { GAME, LOG, plural, STARTING, STOPPED, WORLD } from "./logic/words.ts";
import { Nav, type Page } from "./parts/nav.tsx";
import { useDensity } from "./parts/pixels.ts";
import { TitleBar } from "./parts/title-bar.tsx";
import { CrewScreen } from "./screens/crew.tsx";
import { LevelScreen } from "./screens/level.tsx";
import { MapScreen } from "./screens/map.tsx";
import { Message } from "./screens/message.tsx";
import { SetupScreen } from "./screens/setup.tsx";
import { StatsScreen } from "./screens/stats.tsx";
import { TitleScreen } from "./screens/title.tsx";
import { TrialScreen } from "./screens/trial.tsx";
import { change, useSettings } from "./settings.ts";

const NO_COLOURS: readonly (Colour | undefined)[] = [];
const NO_ROOMS: [number, number][] = [];
/** On a tab that has nothing to say. */
const NOT_PLAYING = { title: "Not playing", text: "Start or go on with a game." };
const NOT_READ = { title: "Nothing read yet", text: "Setup says how far it got." };
const NO_CREW = { title: "No crew here", text: "They show in the story." };

/** Which screen shows when. */
export function App() {
  useDensity();
  const link = useLink();
  const words = useLinkWords(link, GAME, { log: LOG });
  const linked = link === "connected" || link === "stale";
  const [hello, steps, status, place, me, run] = [useTopic("hello"), useTopic("steps"), useTopic("status"), useTopic("place"), useTopic("me"), useTopic("run")];
  const [time, map, deaths, trial, saves] = [useTopic("clock"), useTopic("map"), useTopic("deaths"), useTopic("trial"), useTopic("saves")];
  const seconds = time?.seconds;
  const { hints } = useSettings();
  const art = useArt(linked);
  const [minimap, tiles] = [usePicture("minimap"), usePicture("tiles")];
  const colours = useMemo(() => (minimap ? roomColours(minimap.data.data) : NO_COLOURS), [minimap]);

  const [page, setPage] = useState<Page>("map");
  const stage = status?.stage;
  const inGame = stage === "playing" || stage === "paused";
  const at = place?.active ? place : undefined;
  const level = status?.mode === "level";
  // deaths by room are of the ship, whatever is played now
  const lost = (!level && deaths?.rooms) || NO_ROOMS;
  const here: Room | undefined = inGame ? at?.at : undefined;

  // Names are kept as they come by; a pick by hand ends when the player walks into another room.
  const [names, setNames] = useState(readNames);
  const name = here && at?.name;
  useEffect(() => {
    if (here && name) setNames(remember(names, here, name));
  }, [names, here, name]);
  const [picked, pick] = useState<Room>();
  const [was, setWas] = useState(here);
  if (was !== here && !sameRoom(was, here)) {
    setWas(here);
    pick(undefined);
  }

  const light = (here && colours[roomNumber(here)]) ?? PLAIN;
  const wall = useMemo(() => tiles && wallFor(tiles, light), [tiles, light]);

  const message =
    words && words.kind !== "quiet"
      ? words
      : stage === "unsupported"
        ? UNSUPPORTED
        : stage === "stopped"
          ? STOPPED
          : !stage || stage === "starting"
            ? STARTING
            : undefined;

  const title = (): { text: string; aside?: string; picked?: boolean } => {
    if (page === "setup") return { text: "Setup" };
    if (message || stage === "menu") return { text: GAME };
    if (page === "crew") return { text: "Crew" };
    if (page === "stats" || stage === "complete") return { text: "Stats" };
    if (picked) {
      const n = deathsIn(lost, picked);
      return { picked: true, text: nameOf(names, picked) ?? WORLD, aside: n ? plural(n, "death") : undefined };
    }
    return { text: at?.name ?? (level ? "Player level" : WORLD) };
  };
  const screen = () => {
    if (page === "setup")
      return (
        <SetupScreen
          link={link}
          hello={linked ? hello : undefined}
          steps={linked ? steps : undefined}
          status={linked ? status : undefined}
          art={art}
          hints={hints}
          onHints={(on) => change({ hints: on })}
        />
      );
    if (message) return <Message {...message} sad={message !== STARTING && words?.kind !== "waiting"} />;
    if (stage === "menu" && page === "map") return <TitleScreen saves={saves} />;
    if (stage === "menu") return <Message {...NOT_PLAYING} />;
    if (!run) return <Message {...NOT_READ} />;
    if (page === "crew" && (level || trial?.active)) return <Message {...NO_CREW} />;
    if (page === "crew") return <CrewScreen aboard={run.crew} />;
    if (page === "stats" || stage === "complete")
      return <StatsScreen run={run} seconds={seconds} rooms={lost} names={names} total={level ? undefined : trial?.active ? trial.trinkets : 20} />;
    if (level) return <LevelScreen title={at?.level} run={run} seconds={seconds} />;
    if (trial?.active) return <TrialScreen trial={trial} run={run} seconds={seconds} />;
    return (
      <MapScreen
        map={map}
        here={here}
        final={at?.final === true}
        me={me}
        run={run}
        seconds={seconds}
        colours={colours}
        hints={hints}
        picked={picked}
        onPick={pick}
      />
    );
  };
  const quiet = link === "stale" && page !== "setup";
  return (
    <div className="wall" style={wallStyle(wall, light)}>
      <i className="wall-tiles" />
      <i className="wall-light" />
      <div className="relative flex h-full flex-col">
        <div className={`flex min-h-0 flex-1 flex-col ${quiet ? "opacity-40" : ""}`}>
          <TitleBar {...title()} />
          {screen()}
        </div>
        {quiet && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center">
            <SilenceNote link={link} className="number t5 bg-black/85 px-5 py-4 shadow-[0_0_30px_rgb(0_0_0)]" />
          </div>
        )}
        <Nav page={page} onChange={setPage} />
      </div>
    </div>
  );
}
