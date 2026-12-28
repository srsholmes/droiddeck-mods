import { LinkGate } from "@mods/ui";
import { useState } from "react";
import { ArtProvider } from "./art/pictures.tsx";
import { useLink, useTopic } from "./companion.ts";
import { Desk, Frame, type TabKey } from "./parts/desk.tsx";
import { ChartScreen } from "./screens/chart.tsx";
import { FishScreen } from "./screens/fish.tsx";
import { HoldScreen } from "./screens/hold.tsx";
import { PursuitsScreen } from "./screens/pursuits.tsx";
import { RestingScreen } from "./screens/resting.tsx";
import { SetupScreen } from "./screens/setup.tsx";
import { WaitingScreen } from "./screens/waiting.tsx";
import { useSettings } from "./settings.ts";

/** Picks the screen. Screens themselves live in src/screens, one file each. */
export function App() {
  return (
    <ArtProvider>
      <Desk>
        <Screens />
      </Desk>
    </ArtProvider>
  );
}

function Screens() {
  const link = useLink();
  const playing = useTopic("status")?.stage === "playing";
  const [tab, setTab] = useState<TabKey>("chart");
  if (link === "waiting" || link === "port_busy") return <WaitingScreen link={link} />;
  return (
    <LinkGate link={link} game="DREDGE">
      <Frame strip={playing} tab={tab} onTab={setTab}>
        {tab === "setup" ? <SetupScreen /> : <Playing tab={tab} />}
      </Frame>
    </LinkGate>
  );
}

/** The part of the mod behind each page. */
const PART = { chart: "chart", hold: "hold", pursuits: "quests", fish: "fish" } as const;

function Playing({ tab }: { tab: Exclude<TabKey, "setup"> }) {
  const status = useTopic("status");
  const chart = useTopic("chart");
  const boat = useTopic("boat");
  const marks = useTopic("marks");
  const hold = useTopic("hold");
  const quests = useTopic("quests");
  const fish = useTopic("fish");
  const settings = useSettings();
  const stage = status?.stage;
  if (stage !== "playing") return <RestingScreen stage={stage} />;
  const state = status?.parts[PART[tab]];
  if (state === "off") return <RestingScreen stage={stage} why="off" />;
  const read = state === "ok";
  if (tab === "chart" && chart?.land.length) return <ChartScreen chart={chart} boat={settings.boat ? boat : undefined} marks={marks} />;
  if (tab === "hold" && hold?.grids.length) return <HoldScreen grids={hold.grids} />;
  if (tab === "pursuits" && quests)
    return quests.list.length ? <PursuitsScreen quests={quests} /> : <RestingScreen stage={stage} why={read ? "no-pursuits" : "reading"} />;
  if (tab === "fish" && fish) return fish.list.length ? <FishScreen list={fish.list} /> : <RestingScreen stage={stage} why={read ? "no-fish" : "reading"} />;
  return <RestingScreen stage={stage} />;
}
