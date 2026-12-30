import { live } from "@mods/hollow/live";
import { useMarks } from "@mods/hollow/marks";
import { useForAWhile, useWatcher, Watcher, type Loaded } from "@mods/hollow/news";
import { useSeen } from "@mods/hollow/seen";
import { LinkGate } from "@mods/ui";
import { useEffect, useState } from "react";
import { ArtProvider } from "./art/pictures.tsx";
import { useLink, useTellGame, useTopic } from "./companion.ts";
import { advice } from "./logic/advice.ts";
import { charmIds, creatureIds, findIds, lineFor, newCharm, newPiece, type Line, type News } from "./logic/line.ts";
import { Backdrop, Frame, type TabKey } from "./parts/frame.tsx";
import { Strip } from "./parts/hud.tsx";
import { CharmsScreen } from "./screens/charms.tsx";
import { FindsScreen } from "./screens/finds.tsx";
import { JournalScreen } from "./screens/journal.tsx";
import { MapScreen } from "./screens/map.tsx";
import { SetupScreen } from "./screens/setup.tsx";
import { NotRead, TitleScreen } from "./screens/title.tsx";
import { WaitingScreen } from "./screens/waiting.tsx";
import { places, useSettings } from "./settings.ts";

/** Picks the screen. Screens themselves live in src/screens, one file each. */
export function App() {
  return (
    <ArtProvider>
      <Screens />
    </ArtProvider>
  );
}

const NEWS_MS = 20_000;
const ACT_MS = 6000;

function Screens() {
  const link = useLink();
  const status = useTopic("status");
  const linked = link === "connected" || link === "stale";
  const playing = status?.stage === "playing";
  const read = playing ? status : undefined;
  const topics = {
    knight: useTopic("knight"),
    here: useTopic("here"),
    map: useTopic("map"),
    charms: useTopic("charms"),
    finds: useTopic("finds"),
    journal: useTopic("journal"),
    kills: useTopic("kills"),
  };
  const zone = live(status, "here", topics.here)?.zone;
  const knight = read && live(read, "knight", topics.knight);
  // What the page still holds of the save before this one is not shown. An older mod does not say which save it means.
  const own = <T extends Loaded>(topic: T | undefined) => (topic?.load === undefined || !read?.save || topic.load === read.save.load ? topic : undefined);
  const charms = read && own(live(read, "charms", topics.charms));
  const finds = read && own(live(read, "finds", topics.finds));
  const journal = read && own(live(read, "journal", topics.journal));
  const { hints } = useSettings();
  useTellGame("hide", { parts: places.useHiddenAbove() });

  const [tab, setTab] = useState<TabKey>("map");
  const [goal, setGoal] = useState<number>();
  const go = (to: TabKey, id?: number) => {
    setTab(to);
    setGoal(id);
  };
  useEffect(() => setGoal(undefined), [read?.save?.load]);

  // What is new. Here and not in the map, which is taken off the page with every change of tab.
  const [news, tell] = useForAWhile<News>(NEWS_MS);
  useWatcher(() => new Watcher(charmIds, newCharm), charms, linked, tell);
  useWatcher(() => new Watcher(findIds, newPiece), finds, linked, tell);
  const shade = knight?.shade;
  const lost = shade && `${shade.area} ${shade.x} ${shade.y}`;
  useEffect(() => tell(undefined), [lost, linked, playing]);
  const seen = useSeen(
    "hollow-knight",
    read?.save,
    {
      charms: charms && { load: charms.load, ids: charmIds(charms) },
      finds: finds && { load: finds.load, ids: findIds(finds) },
      journal: journal && { load: journal.load, ids: creatureIds(journal) },
    },
    tab,
  );
  const marks = useMarks("hollow-knight", read?.save);
  const [act, setAct] = useForAWhile<{ text: string; undo?: () => void }>(ACT_MS);
  useEffect(() => setAct(undefined), [read?.save?.load, tab]);
  const line = lineFor(act?.value.text, news?.value, shade, hints ? advice(knight, finds, charms) : undefined);
  const follow = ({ kind, to }: Line) => {
    if (to === "undo") act?.value.undo?.();
    if (kind === "act") setAct(undefined);
    if (kind === "news") tell(undefined);
    if (typeof to === "object") go(to.tab, to.id);
  };

  if (!linked)
    return (
      <Backdrop zone={undefined} strong>
        <WaitingScreen link={link} />
      </Backdrop>
    );
  const screen = () => {
    if (tab === "setup") return <SetupScreen />;
    if (!playing) return <TitleScreen />;
    if (tab === "map") return <MapScreen line={line} onLine={follow} marks={marks} onAct={(text, undo) => setAct({ text, undo })} />;
    if (tab === "charms" && charms) return <CharmsScreen key={goal} charms={charms} first={goal} fresh={seen.inside} />;
    if (tab === "finds" && finds) return <FindsScreen finds={finds} map={live(read, "map", topics.map)} zone={zone} />;
    if (tab === "journal" && journal)
      return <JournalScreen key={journal.load} journal={journal} kills={live(read, "kills", topics.kills)} fresh={seen.inside} />;
    return <NotRead off={status?.parts[tab] === "off"} old={status !== undefined && !(tab in status.parts)} />;
  };
  return (
    <LinkGate link={link} game="Hollow Knight">
      <Frame zone={zone} strong={!playing && tab !== "setup"} tab={tab} fresh={seen.tabs} onTab={go} top={playing && tab !== "map" && <Strip />}>
        {screen()}
      </Frame>
    </LinkGate>
  );
}
