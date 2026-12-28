import { checks, road } from "@mods/gta-de";
import { useOtherVersion } from "@mods/kit/react";
import { useState } from "react";
import { useLink, useTopic } from "./companion.ts";
import { drawn } from "./logic/blips.ts";
import { worded } from "./logic/words.ts";
import { ArtProvider } from "./parts/art.tsx";
import { Bar, type Tab } from "./parts/bar.tsx";
import { LeftScreen } from "./screens/left.tsx";
import { MapScreen } from "./screens/map.tsx";
import { SetupScreen } from "./screens/setup.tsx";
import { WaitingScreen } from "./screens/waiting.tsx";
import { useRemembered } from "./settings.ts";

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
  const [packages, flipPackages] = useRemembered("gta-3.show-packages", "show-packages");
  const [rampages, flipRampages] = useRemembered("gta-3.show-rampages", "show-rampages");
  const way = worded(road(link, stage, "GTA III"), link, stage, useOtherVersion());
  const linked = link === "connected" || link === "stale";
  /* a quiet line leaves the screens open, which say so themselves */
  const playing = linked && stage?.at === "playing" && !!player;
  const [status, groups] = playing ? [newest, counted] : []; // old numbers must not look live

  const screen = () => {
    if (linked && tab === "setup")
      return (
        <SetupScreen
          {...{ hello, stage, status, groups, link }}
          checks={checks(hello, stage, files, { player: !!player, status: !!newest, blips: !!blips, collect: !!counted?.length })}
          switches={[
            { label: "Hidden packages on the map", on: packages, flip: flipPackages },
            { label: "Rampages on the map", on: rampages, flip: flipRampages },
          ]}
        />
      );
    if (linked && tab === "left") return <LeftScreen groups={groups} link={link} />;
    if (!playing) return <WaitingScreen road={way.live ? { ...way, title: "Nothing here yet", text: "Setup shows what can be read from the game." } : way} />;
    const hunted = drawn(groups ?? [], { packages, rampages }, !!status?.mission);
    return <MapScreen {...{ player, status, blips, files, hunted, link }} missing={hello?.missing} />;
  };
  return (
    <main className="relative flex h-full flex-col">
      {screen()}
      {linked && <Bar tab={tab} onTab={setTab} status={status} player={player} vitals={tab === "map" && playing} />}
    </main>
  );
}
