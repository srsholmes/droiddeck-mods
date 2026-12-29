import { live } from "@mods/hollow/live";
import { useForAWhile, useWatcher, Watcher } from "@mods/hollow/news";
import { useSeen } from "@mods/hollow/seen";
import { LinkGate } from "@mods/ui";
import { useEffect, useState } from "react";
import { ArtProvider } from "./art/pictures.tsx";
import { useLink, useTellGame, useTopic } from "./companion.ts";
import { lineFor, movedTask, newTool, taskIds, toolIds, type Line, type News } from "./logic/line.ts";
import { shownTabs, type TabKey } from "./logic/tabs.ts";
import { Backdrop, Frame } from "./parts/frame.tsx";
import { Strip } from "./parts/hud.tsx";
import { CrestScreen } from "./screens/crest.tsx";
import { MapScreen } from "./screens/map.tsx";
import { SetupScreen } from "./screens/setup.tsx";
import { TasksScreen } from "./screens/tasks.tsx";
import { NotRead, TitleScreen } from "./screens/title.tsx";
import { WaitingScreen } from "./screens/waiting.tsx";
import { places, usePin } from "./settings.ts";

/** Picks the screen. Screens themselves live in src/screens, one file each. */
export function App() {
  return (
    <ArtProvider>
      <Screens />
    </ArtProvider>
  );
}

const NEWS_MS = 20_000;

function Screens() {
  const link = useLink();
  const status = useTopic("status");
  const linked = link === "connected" || link === "stale";
  const playing = status?.stage === "playing";
  const read = playing ? status : undefined;
  const zone = live(status, "here", useTopic("here"))?.zone;
  const [hornet, crest, tasks] = [useTopic("hornet"), useTopic("crest"), useTopic("tasks")];
  const now = { hornet: read && live(read, "hornet", hornet), crest: read && live(read, "crest", crest), tasks: read && live(read, "tasks", tasks) };
  useTellGame("hide", { parts: places.useHiddenAbove() });

  const [open, setTab] = useState<TabKey>("map");
  const [goal, setGoal] = useState<string>();
  const tabs = shownTabs(read, now.crest, now.tasks);
  const tab = open === "setup" || !playing || tabs.includes(open) ? open : "map";
  const go = (to: TabKey, id?: string) => {
    setTab(to);
    setGoal(id);
  };

  // What is new. Here and not in the map, which is taken off the page with every change of tab.
  const [news, tell] = useForAWhile<News>(NEWS_MS);
  useWatcher(() => new Watcher(toolIds, newTool), now.crest, linked, tell);
  useWatcher(() => new Watcher(taskIds, movedTask), now.tasks, linked, tell);
  const cocoon = now.hornet?.cocoon;
  const lost = cocoon && `${cocoon.area} ${cocoon.x} ${cocoon.y}`;
  useEffect(() => tell(undefined), [lost, linked, playing]);
  const seen = useSeen(
    "silksong",
    read?.save,
    {
      crest: now.crest && { load: now.crest.load, ids: toolIds(now.crest) },
      tasks: now.tasks && { load: now.tasks.load, ids: taskIds(now.tasks) },
    },
    tab,
  );
  const [pinned, pin] = usePin(read?.save?.slot);
  const line = lineFor(
    news?.value,
    cocoon,
    now.tasks?.list.find((t) => t.id === pinned && !t.done),
  );
  const follow = ({ kind, to }: Line) => {
    if (kind === "news") tell(undefined);
    if (to && to !== "cocoon") go(to.tab, to.id);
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
    if (tab === "map") return <MapScreen line={line} onLine={follow} />;
    if (tab === "crest" && now.crest) return <CrestScreen key={goal} crest={now.crest} first={goal} fresh={seen.inside} />;
    if (tab === "tasks" && now.tasks) return <TasksScreen key={goal} tasks={now.tasks} first={goal} fresh={seen.inside} pinned={pinned} onPin={pin} />;
    return <NotRead off={status?.parts[tab] === "off"} />;
  };
  return (
    <LinkGate link={link} game="Silksong">
      <Frame zone={zone} strong={!playing && tab !== "setup"} tab={tab} tabs={tabs} fresh={seen.tabs} onTab={go} top={playing && tab !== "map" && <Strip />}>
        {screen()}
      </Frame>
    </LinkGate>
  );
}
