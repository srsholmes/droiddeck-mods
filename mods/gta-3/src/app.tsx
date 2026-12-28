import { checks, road } from "@mods/gta-de";
import { useSwitch } from "@mods/gta-de/react";
import { useState } from "react";
import { useLink, useTopic } from "./companion.ts";
import { ArtProvider } from "./parts/art.tsx";
import { Bar, type Tab } from "./parts/bar.tsx";
import { LeftScreen } from "./screens/left.tsx";
import { MapScreen } from "./screens/map.tsx";
import { SetupScreen } from "./screens/setup.tsx";
import { WaitingScreen } from "./screens/waiting.tsx";

export function App() {
  return (
    <ArtProvider files={useTopic("files")}>
      <Screens />
    </ArtProvider>
  );
}

function Screens() {
  const link = useLink();
  const hello = useTopic("hello");
  const stage = useTopic("stage");
  const files = useTopic("files");
  const player = useTopic("player");
  const newest = useTopic("status");
  const blips = useTopic("blips")?.list;
  const counted = useTopic("collect")?.groups;
  const [tab, setTab] = useState<Tab>("map");
  const [packages, flipPackages] = useSwitch("show-packages");
  const [rampages, flipRampages] = useSwitch("show-rampages");
  const way = road(link, stage, "GTA III");
  const linked = link === "connected" || link === "stale";
  /* a quiet line leaves the map open, which says so itself */
  const playing = linked && stage?.at === "playing" && !!player;
  const [status, groups] = playing ? [newest, counted] : []; // old numbers must not look live

  const screen = () => {
    if (linked && tab === "setup")
      return (
        <SetupScreen
          {...{ hello, stage, status, groups }}
          checks={checks(hello, stage, files, { player: !!player, status: !!newest, blips: !!blips, collect: !!counted?.length })}
          switches={[
            { label: "Hidden packages on the map", on: packages, flip: () => flipPackages(!packages) },
            { label: "Rampages on the map", on: rampages, flip: () => flipRampages(!rampages) },
          ]}
        />
      );
    if (linked && tab === "left") return <LeftScreen groups={groups} />;
    if (!playing) return <WaitingScreen road={way.live ? { ...way, title: "Nothing here yet", text: "Setup shows what can be read from the game." } : way} />;
    const hunted = (groups ?? []).filter((g) => (g.kind === "packages" && packages) || (g.kind === "rampages" && rampages));
    return <MapScreen {...{ player, status, blips, files, hunted }} stale={link === "stale"} />;
  };
  return (
    <main className="relative flex h-full flex-col">
      {screen()}
      {linked && <Bar tab={tab} onTab={setTab} status={status} player={player} vitals={tab === "map" && playing} />}
    </main>
  );
}
