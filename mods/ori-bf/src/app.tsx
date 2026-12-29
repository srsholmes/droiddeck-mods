import { useOtherVersion } from "@mods/kit/react";
import { SilenceNote } from "@mods/ui";
import { useMemo, useState } from "react";
import { useArt, usePaintings } from "./art/use-art.ts";
import { useLink, useTopic } from "./companion.ts";
import { gaveUp, pauseWord } from "./logic/words.ts";
import { Nav, type Page } from "./parts/nav.tsx";
import { Scene } from "./parts/scene.tsx";
import { MapScreen } from "./screens/map.tsx";
import { OriScreen } from "./screens/ori.tsx";
import { SetupScreen } from "./screens/setup.tsx";
import { SkillsScreen } from "./screens/skills.tsx";
import { WaitingScreen } from "./screens/waiting.tsx";
import { change, useSettings } from "./settings.ts";

const UNCHECKED = "This game version isn't supported yet: things may be missing or wrong";

/** Which screen shows when: how far the start is, then the page the player picked. */
export function App() {
  const link = useLink();
  const otherVersion = useOtherVersion();
  const hello = useTopic("hello");
  const status = useTopic("status");
  const place = useTopic("place");
  const world = useTopic("world");
  const [allSeen, allIcons, allOri, allHave, goal] = [useTopic("seen"), useTopic("icons"), useTopic("ori"), useTopic("have"), useTopic("goal")];
  const seen = gaveUp(status, "rooms") ? undefined : allSeen;
  const icons = gaveUp(status, "icons") ? undefined : allIcons;
  const ori = gaveUp(status, "numbers") ? undefined : allOri;
  const have = gaveUp(status, "abilities") ? undefined : allHave;
  const tree = useTopic("tree");
  const pictures = useTopic("pictures");
  const [page, setPage] = useState<Page>("map");
  const { hints } = useSettings();
  const setHints = (on: boolean) => change({ hints: on });
  const art = useArt();

  // Menus and scenes have no area; the last map stays, dimmed.
  const [last, setLast] = useState<typeof place>();
  if (place?.area !== undefined && place !== last) setLast(place);
  else if (!place && last) setLast(undefined); // a new start of the game
  const here = place?.area !== undefined ? place : last;

  const area = here?.area;
  const paintings = usePaintings(
    useMemo(() => {
      const known = seen?.areas.filter((a) => a.id !== area && !a.shut && /[12]/.test(a.rooms)).map((a) => a.id) ?? [];
      return area ? [area, ...known] : [];
    }, [seen, area]),
  );

  const map = world !== undefined && seen !== undefined;
  const setup = <SetupScreen link={link} hello={hello} status={status} pictures={pictures} map={map} hints={hints} onHints={setHints} />;
  // The topics of the last game stay after it has closed, so the link decides first.
  if ((link !== "connected" && link !== "stale") || otherVersion || !here || area === undefined)
    return (
      <Scene soft>
        {page === "setup" ? setup : <WaitingScreen art={art} link={link} heard={hello !== undefined} place={place} onSetup={() => setPage("setup")} />}
        {page === "setup" && <Nav art={art} page={page} onChange={setPage} />}
      </Scene>
    );

  const quiet = link === "stale";
  const pause = place && pauseWord(place);
  const unchecked = hello && !hello.game ? UNCHECKED : undefined;
  return (
    <Scene painting={paintings.get(area)} area={area} soft={page !== "map"}>
      {page === "map" && (
        <MapScreen
          art={art}
          paintings={paintings}
          area={area}
          place={here}
          world={world}
          seen={seen}
          icons={icons}
          goal={gaveUp(status, "goal") ? undefined : goal}
          have={have}
          hints={hints}
          onHints={setHints}
          note={quiet ? <SilenceNote link={link} /> : (pause ?? unchecked)}
          broken={gaveUp(status, "map") || gaveUp(status, "rooms")}
          dim={quiet || pause !== undefined}
        />
      )}
      <div className={quiet ? "opacity-40" : ""}>
        {page === "skills" && <SkillsScreen art={art} tree={tree} have={have} ori={ori} broken={gaveUp(status, "skill tree")} />}
        {page === "ori" && <OriScreen art={art} ori={ori} have={have} onSetup={() => setPage("setup")} />}
      </div>
      {page === "setup" && setup}
      {(page === "ori" || page === "skills") && (
        <div className="page pointer-events-none grid place-items-center">
          <SilenceNote link={link} className="shade name" />
        </div>
      )}
      <Nav art={art} page={page} onChange={setPage} />
    </Scene>
  );
}
