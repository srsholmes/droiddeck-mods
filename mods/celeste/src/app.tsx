import { useOtherVersion } from "@mods/kit/react";
import { SilenceNote } from "@mods/ui";
import { useState } from "react";
import { useLink, useTopic } from "./companion.ts";
import { live, pinned, type Pin } from "./logic/live.ts";
import { GalleryProvider, useGallery } from "./parts/pics.tsx";
import { useSeen } from "./parts/seen.ts";
import { Sky } from "./parts/sky.tsx";
import { Tab } from "./parts/tab.tsx";
import { Title } from "./parts/title.tsx";
import { BerriesScreen } from "./screens/berries.tsx";
import { JournalScreen } from "./screens/journal.tsx";
import { MapScreen } from "./screens/map.tsx";
import { SetupScreen } from "./screens/setup.tsx";
import { LinkScreen, WaitingScreen } from "./screens/waiting.tsx";

type Screen = "map" | "berries" | "journal" | "setup";

export function App() {
  return (
    <GalleryProvider>
      <Stage />
    </GalleryProvider>
  );
}

/** Picks the screen. Screens themselves live in src/screens, one file each. */
function Stage() {
  const link = useLink();
  const otherVersion = useOtherVersion();
  const status = useTopic("status");
  const { stopped, chapter, found, visited, now, lost } = live({
    status,
    chapter: useTopic("chapter"),
    found: useTopic("found"),
    now: useTopic("now"),
  });
  const gallery = useGallery();
  const [screen, show] = useState<Screen>("map");
  const [pin, setPin] = useState<Pin>();

  const playing = status?.stage === "playing";
  const berry = pinned(pin, chapter);
  const seen = useSeen(chapter, visited, now?.room);
  if (chapter) gallery.enter(chapter.map, (chapter.spikes ?? "default").toLowerCase());

  if (link === "waiting" || link === "port_busy" || otherVersion || !status)
    return (
      <Title>
        <LinkScreen link={link} />
      </Title>
    );

  const calm = playing && !lost && !now?.paused;
  const go = (next: Screen) => {
    setPin(undefined);
    show(next);
  };
  const body =
    screen === "setup" ? (
      <SetupScreen />
    ) : screen === "journal" ? (
      <JournalScreen current={chapter?.id} />
    ) : link === "stale" && !chapter ? (
      <LinkScreen link={link} />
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
        <SilenceNote link={link} className="glass absolute left-1/2 top-[64px] -translate-x-1/2 whitespace-nowrap px-4 py-1.5 text-[17px]" />
      )}
      <nav className="absolute inset-x-2 bottom-2 flex h-[48px] gap-1.5">
        <Tab label="Map" pic="menu/play" shape="peak" on={screen === "map"} onClick={() => go("map")} />
        <Tab label="Berries" pic="collectables/strawberry" shape="berry" on={screen === "berries"} onClick={() => go("berries")} />
        <Tab label="Journal" pic="menu/journal" shape="book" on={screen === "journal"} onClick={() => go("journal")} />
        <Tab label="Setup" pic="" shape="gear" small on={screen === "setup"} onClick={() => go("setup")} />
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
