import { useOtherVersion } from "@mods/kit/react";
import { SilenceNote } from "@mods/ui";
import { useState } from "react";
import { useArt } from "./art/use-art.ts";
import { useLink, useTopic } from "./companion.ts";
import { areas } from "./data/areas.ts";
import { ofThisSave } from "./logic/save.ts";
import { gaveUp, pauseWord } from "./logic/words.ts";
import { Nav, type Page } from "./parts/nav.tsx";
import { Scene } from "./parts/scene.tsx";
import { MapScreen } from "./screens/map.tsx";
import { OriScreen } from "./screens/ori.tsx";
import { QuestsScreen } from "./screens/quests.tsx";
import { SetupScreen } from "./screens/setup.tsx";
import { WaitingScreen } from "./screens/waiting.tsx";
import { change, useSettings } from "./settings.ts";

const ROOMS_GONE = "Newly found rooms are missing"; // the game part stopped reading them
const UNCHECKED = "This game version isn't supported yet: things may be missing or wrong";

/** Which screen shows when: how far the start is, then the page the player picked. */
export function App() {
  const link = useLink();
  const otherVersion = useOtherVersion();
  const hello = useTopic("hello");
  const place = useTopic("place");
  const outline = useTopic("outline");
  const rooms = ofThisSave(useTopic("rooms"), place);
  const allIcons = ofThisSave(useTopic("icons"), place);
  const anyOri = ofThisSave(useTopic("ori"), place);
  const anyQuests = ofThisSave(useTopic("quests"), place);
  const icons = gaveUp(hello, "icons") ? undefined : allIcons;
  const ori = gaveUp(hello, "ori") ? undefined : anyOri;
  const quests = gaveUp(hello, "quests") ? undefined : anyQuests;
  const pictures = useTopic("pictures");
  const [page, setPage] = useState<Page>("map");
  const { hints } = useSettings();
  const setHints = (on: boolean) => change({ hints: on });
  const art = useArt();

  // Menus and cut scenes have no area; the last map stays, dimmed.
  const [last, setLast] = useState<typeof place>();
  if (place?.area !== undefined && place !== last) setLast(place);
  else if (!place && last) setLast(undefined); // a new start of the game
  const before = ofThisSave(last, place) ?? (place && outline && rooms ? { ...place, area: outline.area } : undefined);
  const here = place?.area !== undefined ? place : before;

  const setup = <SetupScreen link={link} hello={hello} pictures={pictures} hints={hints} onHints={setHints} />;
  // The topics of the last game stay after it has closed, so the link decides first.
  if ((link !== "connected" && link !== "stale") || otherVersion || here?.area === undefined)
    return (
      <Scene art={art} soft>
        {page === "setup" ? setup : <WaitingScreen art={art} link={link} hello={hello} place={place} onSetup={() => setPage("setup")} />}
        {page === "setup" && <Nav art={art} page={page} onChange={setPage} />}
      </Scene>
    );

  const quiet = link === "stale";
  const pause = place && pauseWord(place);
  const away = place?.doing === "play" ? undefined : pause; // what Ori carries is still read outside every area
  const roomsGone = gaveUp(hello, "rooms") ? ROOMS_GONE : undefined;
  const unchecked = hello && !hello.game ? UNCHECKED : undefined;
  const painting = here.area in areas && !pictures?.maps.includes(here.area) && !pictures?.failed.includes(here.area);
  return (
    <Scene art={art} area={here.area} soft={page !== "map"}>
      {page === "map" && (
        <MapScreen
          art={art}
          area={here.area}
          place={here}
          outline={outline}
          rooms={rooms}
          icons={icons}
          hints={hints}
          onHints={setHints}
          painting={painting}
          note={quiet ? <SilenceNote link={link} /> : (pause ?? roomsGone ?? unchecked)}
          dim={quiet || (pause ?? roomsGone) !== undefined}
        />
      )}
      <div className={quiet || away ? "opacity-40" : ""}>
        {page === "ori" && <OriScreen art={art} ori={ori} onSetup={() => setPage("setup")} />}
        {page === "quests" && <QuestsScreen art={art} list={quests?.list} />}
      </div>
      {page === "setup" && setup}
      {(page === "ori" || page === "quests") && (
        <div className="page pointer-events-none grid place-items-center">
          {quiet ? (
            <SilenceNote link={link} className="shade name" />
          ) : (
            away && (
              <p data-over className="shade name">
                {away}
              </p>
            )
          )}
        </div>
      )}
      <Nav art={art} page={page} onChange={setPage} />
    </Scene>
  );
}
