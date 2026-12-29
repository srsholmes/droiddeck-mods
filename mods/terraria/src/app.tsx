import { useOtherVersion } from "@mods/kit/react";
import { SilenceNote } from "@mods/ui";
import { useState } from "react";
import { PicturesProvider, useFilesOpen } from "./art/pictures.tsx";
import { useLink, useTellGame, useTopic } from "./companion.ts";
import { Quiet } from "./parts/frame.tsx";
import { Hud } from "./parts/hud.tsx";
import { useLive } from "./parts/live.ts";
import { Scene } from "./parts/scene.tsx";
import { Tab } from "./parts/tab.tsx";
import { BagScreen } from "./screens/bag.tsx";
import { CraftScreen } from "./screens/craft.tsx";
import { MapScreen } from "./screens/map.tsx";
import { NextScreen } from "./screens/next.tsx";
import { NowScreen } from "./screens/now.tsx";
import { SetupScreen } from "./screens/setup.tsx";
import { WaitingScreen } from "./screens/waiting.tsx";
import { WorldScreen } from "./screens/world.tsx";
import { places, useSettings } from "./settings.ts";

type Screen = "map" | "bag" | "craft" | "next" | "setup";

export function App() {
  return (
    <PicturesProvider>
      <Stage />
    </PicturesProvider>
  );
}

/** Picks the screen. Screens themselves live in src/screens, one file each. */
function Stage() {
  const link = useLink();
  const otherVersion = useOtherVersion();
  const status = useTopic("status");
  const me = useLive("me");
  const world = useLive("world");
  const { hints } = useSettings();
  const [screen, show] = useState<Screen>("map");
  const map = places.useOnPage("map");
  const files = useFilesOpen();
  // Without the game's folder this page has no map, so the one on top is not taken away.
  useTellGame("hide", { parts: places.useHiddenAbove().filter((part) => part !== "map" || files) });

  if (link === "waiting" || link === "port_busy" || otherVersion || !status)
    return (
      <Scene dim={0}>
        <WaitingScreen link={link} />
      </Scene>
    );
  if (status.stage !== "playing")
    return (
      <Scene dim={0}>
        {screen === "setup" ? (
          <div className="h-full p-1.5 pb-[62px]">
            <SetupScreen />
          </div>
        ) : link === "stale" ? (
          <WaitingScreen link={link} />
        ) : (
          <Quiet
            logo
            title="Terraria"
            text={
              status.stage === "stopped"
                ? "The companion stopped; the game goes on without it. Setup says why. Start the game again to try once more"
                : "Pick a world, and your map opens here"
            }
          />
        )}
        <div className="absolute bottom-1.5 right-1.5 flex h-[48px] w-[60px]">
          <Tab label="Setup" pic="Item_509" on={screen === "setup"} onClick={() => show(screen === "setup" ? "map" : "setup")} />
        </div>
      </Scene>
    );

  return (
    <Scene me={me} world={world} dim={screen === "map" ? 0.1 : 0.22}>
      <div className="flex h-full flex-col gap-2 p-2">
        <Hud me={me} world={world} />
        <main className={`relative min-h-0 flex-1 ${link === "stale" ? "opacity-60 saturate-50" : ""}`}>
          {screen === "map" && (map ? <MapScreen me={me} world={world} /> : <NowScreen me={me} world={world} />)}
          {screen === "bag" && <BagScreen onCraft={() => show("craft")} />}
          {screen === "craft" && <CraftScreen onBack={() => show("bag")} />}
          {screen === "next" && (hints ? <NextScreen me={me} world={world} /> : <WorldScreen />)}
          {screen === "setup" && <SetupScreen />}
        </main>
        <SilenceNote link={link} className="panel red absolute left-1/2 top-[74px] -translate-x-1/2 whitespace-nowrap px-4 py-1.5" />
        <nav className="flex h-[46px] shrink-0 gap-2">
          <Tab label={map ? "Map" : "Now"} pic={map ? "Item_1315" : "Item_17"} on={screen === "map"} onClick={() => show("map")} wide />
          <Tab label="Bag" pic="Item_48" on={screen === "bag" || screen === "craft"} onClick={() => show("bag")} wide />
          <Tab label={hints ? "Next" : "World"} pic="Item_43" on={screen === "next"} onClick={() => show("next")} wide />
          <Tab label="Setup" pic="Item_509" on={screen === "setup"} onClick={() => show("setup")} />
        </nav>
      </div>
    </Scene>
  );
}
