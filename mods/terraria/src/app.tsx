import { useState, type ReactNode } from "react";
import { Backdrop } from "./backdrop.tsx";
import { useLink, useTopic } from "./companion.ts";
import { Quiet } from "./frame.tsx";
import { Hud } from "./hud.tsx";
import { useLive } from "./live.ts";
import { Pic, PicturesProvider } from "./pictures.tsx";
import type { Me, World } from "./protocol.ts";
import { BagScreen } from "./screens/bag.tsx";
import { CraftScreen } from "./screens/craft.tsx";
import { MapScreen } from "./screens/map.tsx";
import { MoreScreen } from "./screens/more.tsx";
import { NextScreen } from "./screens/next.tsx";
import { WaitingScreen } from "./screens/waiting.tsx";
import { SettingsProvider } from "./settings.tsx";

type Screen = "map" | "bag" | "craft" | "next" | "more";
const SCREENS: readonly string[] = ["map", "bag", "craft", "next", "more"];
/** In the preview a recording opens the screen it is named after ("bag-no-ammo"), so the checks see every screen. DroidDeck adds no such thing. */
const first = new URLSearchParams(location.search).get("fixture")?.split("-")[0] ?? "";
const asked = SCREENS.includes(first) ? (first as Screen) : "map";

export function App() {
  return (
    <SettingsProvider>
      <PicturesProvider>
        <Stage />
      </PicturesProvider>
    </SettingsProvider>
  );
}

/** Picks the screen. Screens themselves live in src/screens, one file each. */
function Stage() {
  const link = useLink();
  const status = useTopic("status");
  const me = useLive("me");
  const world = useLive("world");
  const [screen, show] = useState<Screen>(asked);

  if (link === "waiting" || link === "port_busy" || !status)
    return (
      <Scene dim={0}>
        <WaitingScreen busy={link === "port_busy"} />
      </Scene>
    );
  if (status.stage !== "playing")
    return (
      <Scene dim={0}>
        {screen === "more" ? (
          <div className="h-full p-1.5 pb-[62px]">
            <MoreScreen />
          </div>
        ) : (
          <Quiet
            logo
            title="Terraria"
            text={
              link === "stale"
                ? "The game has gone quiet"
                : status.stage === "stopped"
                  ? "The companion stopped; the game goes on without it. More says why. Start the game again to try once more"
                  : "Pick a world, and your map opens here"
            }
          />
        )}
        <div className="absolute bottom-1.5 right-1.5 flex h-[48px] w-[60px]">
          <Tab label="More" pic="Item_509" on={screen === "more"} onClick={() => show(screen === "more" ? "map" : "more")} />
        </div>
      </Scene>
    );

  return (
    <Scene me={me} world={world} dim={screen === "map" ? 0.1 : 0.22}>
      <div className="flex h-full flex-col gap-2 p-2">
        <Hud me={me} world={world} />
        <main className={`relative min-h-0 flex-1 ${link === "stale" ? "opacity-60 saturate-50" : ""}`}>
          {screen === "map" && <MapScreen me={me} world={world} />}
          {screen === "bag" && <BagScreen onCraft={() => show("craft")} />}
          {screen === "craft" && <CraftScreen onBack={() => show("bag")} />}
          {screen === "next" && <NextScreen me={me} world={world} />}
          {screen === "more" && <MoreScreen />}
        </main>
        {link === "stale" && (
          <p className="panel red absolute left-1/2 top-[74px] -translate-x-1/2 whitespace-nowrap px-4 py-1.5">The game has gone quiet. This may be old.</p>
        )}
        <nav className="flex h-[46px] shrink-0 gap-2">
          <Tab label="Map" pic="Item_1315" on={screen === "map"} onClick={() => show("map")} wide />
          <Tab label="Bag" pic="Item_48" on={screen === "bag" || screen === "craft"} onClick={() => show("bag")} wide />
          <Tab label="Next" pic="Item_43" on={screen === "next"} onClick={() => show("next")} wide />
          <Tab label="More" pic="Item_509" on={screen === "more"} onClick={() => show("more")} />
        </nav>
      </div>
    </Scene>
  );
}

const Scene = ({ me, world, dim, children }: { me?: Me | undefined; world?: World | undefined; dim: number; children: ReactNode }) => (
  <div className="relative h-full">
    <Backdrop me={me} world={world} dim={dim} />
    <div className="relative h-full">{children}</div>
  </div>
);

function Tab({ label, pic, on, onClick, wide = false }: { label: string; pic: string; on: boolean; onClick: () => void; wide?: boolean }) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-current={on ? "page" : undefined}
      onClick={onClick}
      className={`panel ${on ? "gold" : ""} flex min-w-[56px] items-center justify-center gap-2 font-display text-[20px] ${wide ? "flex-1" : ""}`}
    >
      <Pic name={pic} size={28}>
        {!wide && <span className="text-[26px] leading-none">⋯</span>}
      </Pic>
      {wide && label}
    </button>
  );
}
