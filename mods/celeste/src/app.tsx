import { useState, type ReactNode } from "react";
import { GalleryProvider, Pic, useGallery } from "./art.tsx";
import { useGameFile, useLink, useTopic } from "./companion.ts";
import { live, pinned, type Pin } from "./logic/live.ts";
import { BerriesScreen } from "./screens/berries.tsx";
import { JournalScreen } from "./screens/journal.tsx";
import { MapScreen } from "./screens/map.tsx";
import { MoreScreen } from "./screens/more.tsx";
import { WaitingScreen } from "./screens/waiting.tsx";
import { useSeen } from "./seen.ts";
import { SettingsProvider } from "./settings.tsx";
import { Shape, type ShapeName } from "./shapes.tsx";
import { Sky } from "./sky.tsx";

type Screen = "map" | "berries" | "journal" | "more";
const SCREENS: readonly string[] = ["map", "berries", "journal", "more"];
/** In the preview a recording opens the screen it is named after ("berries-usual"), so the checks see every screen. DroidDeck adds no such thing. */
const first = new URLSearchParams(location.search).get("fixture")?.split("-")[0] ?? "";
const asked = SCREENS.includes(first) ? (first as Screen) : "map";

export function App() {
  return (
    <SettingsProvider>
      <GalleryProvider>
        <Stage />
      </GalleryProvider>
    </SettingsProvider>
  );
}

/** Picks the screen. Screens themselves live in src/screens, one file each. */
function Stage() {
  const link = useLink();
  const status = useTopic("status");
  const { stopped, chapter, found, visited, now, lost } = live({
    status,
    chapter: useTopic("chapter"),
    found: useTopic("found"),
    now: useTopic("now"),
  });
  const gallery = useGallery();
  const [screen, show] = useState<Screen>(asked);
  const [pin, setPin] = useState<Pin>();

  const playing = status?.stage === "playing";
  const berry = pinned(pin, chapter);
  const seen = useSeen(chapter, visited, now?.room);
  if (chapter) gallery.enter(chapter.map, (chapter.spikes ?? "default").toLowerCase());

  if (link === "waiting" || link === "port_busy" || !status)
    return (
      <Title>
        <WaitingScreen why={link === "port_busy" ? "busy" : "starting"} />
      </Title>
    );

  const calm = playing && !lost && !now?.paused;
  const go = (next: Screen) => {
    setPin(undefined);
    show(next);
  };
  const body =
    screen === "more" ? (
      <MoreScreen />
    ) : screen === "journal" ? (
      <JournalScreen current={chapter?.id} />
    ) : link === "stale" && !chapter ? (
      <WaitingScreen why="quiet" />
    ) : stopped ? (
      <WaitingScreen why="stopped" />
    ) : !playing ? (
      <WaitingScreen why="menu" />
    ) : !chapter ? (
      <WaitingScreen why="chapter" />
    ) : screen === "berries" ? (
      <BerriesScreen
        chapter={chapter}
        found={found}
        seen={seen}
        onShow={(wanted) => {
          show("map");
          setPin({ chapter, berry: wanted });
        }}
      />
    ) : (
      <MapScreen chapter={chapter} found={found} now={now} seen={seen} lost={lost} pin={berry} onUnpin={() => setPin(undefined)} calm={calm && !berry} />
    );

  const inside = (
    <>
      <main className={`absolute inset-0 ${link === "stale" ? "opacity-60 saturate-50" : ""}`}>{body}</main>
      {link === "stale" && chapter && (
        <p className="glass absolute left-1/2 top-[64px] -translate-x-1/2 whitespace-nowrap px-4 py-1.5 text-[17px]">
          The game has gone quiet. This may be old.
        </p>
      )}
      <nav className="absolute inset-x-2 bottom-2 flex h-[48px] gap-1.5">
        <Tab label="Map" pic="menu/play" shape="peak" on={screen === "map"} onClick={() => go("map")} />
        <Tab label="Berries" pic="collectables/strawberry" shape="berry" on={screen === "berries"} onClick={() => go("berries")} />
        <Tab label="Journal" pic="menu/journal" shape="book" on={screen === "journal"} onClick={() => go("journal")} />
        <Tab label="Settings" pic="" shape="gear" small on={screen === "more"} onClick={() => go("more")} />
      </nav>
    </>
  );
  if (!chapter) return <Title>{inside}</Title>;
  return (
    <div className="relative h-full overflow-hidden">
      <Sky chapter={chapter} room={now?.room} dim={screen === "map" && calm ? 0.2 : 0} />
      {inside}
    </div>
  );
}

/** Behind the menu and the waiting page: the game's own cover painting. */
function Title({ children }: { children: ReactNode }) {
  const cover = useGameFile("Content/Graphics/SplashScreen.png");
  const open = useGallery().open;
  return (
    <div className="relative h-full overflow-hidden">
      <Sky dim={0} />
      {open && (
        <div
          aria-hidden
          className="absolute inset-0 bg-cover bg-[position:52%_30%]"
          style={{ backgroundImage: `linear-gradient(rgb(12 10 34 / 0.05) 30%, rgb(12 10 34 / 0.75)), url("${cover}")` }}
        />
      )}
      <div className="absolute inset-0">{children}</div>
    </div>
  );
}

function Tab({
  label,
  pic,
  shape,
  on,
  onClick,
  small = false,
}: {
  label: string;
  pic: string;
  shape: ShapeName;
  on: boolean;
  onClick: () => void;
  small?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-current={on ? "page" : undefined}
      onClick={onClick}
      className={`tab flex min-w-[48px] items-center justify-center gap-1 min-[460px]:gap-1.5 font-display text-[16px] min-[460px]:text-[19px] ${on ? "on" : ""} ${small ? "" : "flex-1"}`}
    >
      <Pic name={pic} size={28}>
        <Shape name={shape} size={22} />
      </Pic>
      {!small && label}
    </button>
  );
}
