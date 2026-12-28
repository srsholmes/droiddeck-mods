import { useEffect, useState } from "react";
import { useArt } from "./art/use-art.ts";
import { useLink, useTopic } from "./companion.ts";
import { pauseWord, waitingWords } from "./logic/words.ts";
import { Nav, type Page } from "./parts/nav.tsx";
import { Scene } from "./parts/scene.tsx";
import { useSilence } from "./parts/use-silence.ts";
import { MapScreen } from "./screens/map.tsx";
import { OriScreen } from "./screens/ori.tsx";
import { QuestsScreen } from "./screens/quests.tsx";
import { SetupScreen } from "./screens/setup.tsx";
import { WaitingScreen } from "./screens/waiting.tsx";

const UNCHECKED = "This game version isn't supported yet: things may be missing or wrong";

/** Which screen shows when: how far the start is, then the page the player picked. */
export function App() {
  const link = useLink();
  const hello = useTopic("hello");
  const place = useTopic("place");
  const outline = useTopic("outline");
  const rooms = useTopic("rooms");
  const icons = useTopic("icons");
  const ori = useTopic("ori");
  const quests = useTopic("quests");
  const pictures = useTopic("pictures");
  const [page, setPage] = useState<Page>("map");
  const art = useArt();
  const silence = useSilence(link);

  // Menus and cut scenes have no area; the last map stays, dimmed.
  const [last, setLast] = useState<typeof place>();
  if (place?.area !== undefined && place !== last) setLast(place);
  else if (!place && last) setLast(undefined); // a new start of the game
  const here = place?.area !== undefined ? place : (last ?? (place && outline ? { ...place, area: outline.area } : undefined));

  const [long, setLong] = useState(false);
  const waiting = here ? undefined : waitingWords(link, hello, place, long);
  useEffect(() => {
    const timer = setTimeout(() => setLong(true), 120_000);
    return () => clearTimeout(timer);
  }, []);

  const setup = <SetupScreen link={link} hello={hello} pictures={pictures} />;
  if (waiting || !here || here.area === undefined)
    return (
      <Scene art={art} soft>
        {page === "setup" ? setup : waiting && <WaitingScreen art={art} words={waiting} onSetup={hello && (() => setPage("setup"))} />}
        {page === "setup" && <Nav art={art} page={page} onChange={setPage} />}
      </Scene>
    );

  const pause = place && pauseWord(place.doing);
  const unchecked = hello && !hello.game ? UNCHECKED : undefined;
  const painting = !pictures?.maps.includes(here.area) && !pictures?.failed.includes(here.area);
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
          painting={painting}
          note={silence ?? pause ?? unchecked}
          dim={silence !== undefined || pause !== undefined}
        />
      )}
      {page === "ori" && <OriScreen art={art} ori={ori} onSetup={() => setPage("setup")} />}
      {page === "quests" && <QuestsScreen art={art} list={quests?.list} />}
      {page === "setup" && setup}
      {page !== "map" && silence && <p className="shade absolute left-4 top-1 text-[15px] text-danger">{silence}</p>}
      <Nav art={art} page={page} onChange={setPage} />
    </Scene>
  );
}
