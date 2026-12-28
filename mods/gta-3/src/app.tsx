import { useSwitch } from "@mods/gta-de/react";
import { useState } from "react";
import { useLink, useTopic } from "./companion.ts";
import { waiting } from "./logic/stage.ts";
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
  const groups = useTopic("collect")?.groups;
  const [tab, setTab] = useState<Tab>("map");
  const [packages, flipPackages] = useSwitch("show-packages");
  const [rampages, flipRampages] = useSwitch("show-rampages");
  const wait = waiting(link, stage, !!player);
  const status = wait ? undefined : newest; // old numbers must not look live
  const linked = link === "connected" || link === "stale";

  const screen = () => {
    if (linked && tab === "setup")
      return (
        <SetupScreen
          {...{ hello, stage, files, status, groups }}
          switches={[
            { label: "Hidden packages on the map", on: packages, flip: () => flipPackages(!packages) },
            { label: "Rampages on the map", on: rampages, flip: () => flipRampages(!rampages) },
          ]}
        />
      );
    if (linked && tab === "left") return <LeftScreen groups={groups} />;
    if (wait || !player) return <WaitingScreen {...(wait ?? { title: "Load your game", text: "", done: 2 })} />;
    const hunted = (groups ?? []).filter((g) => (g.kind === "packages" && packages) || (g.kind === "rampages" && rampages));
    return <MapScreen {...{ player, status, blips, files, hunted }} stale={link === "stale"} />;
  };
  return (
    <main className="relative flex h-full flex-col">
      {screen()}
      {linked && <Bar tab={tab} onTab={setTab} status={status} player={player} vitals={tab === "map" && !wait} />}
    </main>
  );
}
