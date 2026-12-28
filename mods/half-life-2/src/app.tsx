import { linkWords } from "@mods/ui";
import { useEffect, useState } from "react";
import { useLink, useTopic } from "./companion.ts";
import { chapterOf, isMenuMap } from "./data/chapters.ts";
import { lastOpenTick } from "./logic/finds.ts";
import { useRemembered } from "./logic/memory.ts";
import { Frame, type TabKey } from "./parts/frame.tsx";
import { AMMO } from "./protocol.ts";
import { ChapterScreen } from "./screens/chapter.tsx";
import { SetupScreen } from "./screens/setup.tsx";
import { LOW_HEALTH, SuitScreen } from "./screens/suit.tsx";
import { UnknownPlaceScreen } from "./screens/unknown-place.tsx";
import { WaitingScreen } from "./screens/waiting.tsx";
import { change, useSettings } from "./settings.ts";

/** Picks the screen. Screens themselves live in src/screens, one file each. */
export function App() {
  const link = useLink();
  const reading = useTopic("reading");
  const vitals = useTopic("vitals");
  const ammo = useTopic("ammo");
  const place = useTopic("place");
  const written = useTopic("found")?.caches ?? [];
  const { hints } = useSettings();
  const [tab, setTab] = useState<TabKey>("suit");
  const seen = useRemembered("half-life-2.ammo-seen", "ammo-seen");
  const ticked = useRemembered("half-life-2.caches-ticked", "caches-ticked");

  const carried = AMMO.filter((a) => (ammo?.stock[a] ?? 0) > 0).join();
  useEffect(() => {
    seen.add(carried ? carried.split(",") : []);
  }, [carried]);

  const steps = { log: link !== "waiting", loop: reading?.loop === true, player: reading?.player === true };
  const words = linkWords(link, "Half-Life 2");
  if (words && words.kind !== "quiet") return <WaitingScreen title={words.title} text={words.text} steps={steps} />;
  if (!reading?.loop) return <WaitingScreen title="Half-Life 2 is starting" text="The page fills in by itself once you are in the game." steps={steps} />;
  if (place && isMenuMap(place.map)) return <WaitingScreen title="Main menu" text="Load a save or start a chapter." />;
  if (!reading.player || !vitals || !ammo)
    return (
      <WaitingScreen
        title="Waiting for you"
        text="Shown while loading. If it stays while you play, this version of the game does not answer: turn the companion off."
        steps={steps}
      />
    );

  const chapter = place && chapterOf(place.map);
  const frame = { place: chapter?.painting ?? 1, link, tab, onTab: setTab };
  if (tab === "suit")
    return (
      <Frame {...frame} danger={vitals.health < LOW_HEALTH} old={reading.old}>
        <SuitScreen hints={hints} vitals={vitals} ammo={ammo} seen={new Set([...seen.names, ...(carried ? carried.split(",") : [])])} />
      </Frame>
    );
  if (tab === "setup")
    return (
      <Frame {...frame}>
        <SetupScreen quiet={link === "stale"} old={reading.old === true} map={place?.map} />
      </Frame>
    );
  return (
    <Frame {...frame}>
      {place && chapter ? (
        <ChapterScreen
          hints={hints}
          onHints={() => change({ hints: true })}
          chapter={chapter}
          map={place.map}
          at={place.at}
          found={new Set([...written, ...ticked.names])}
          undo={lastOpenTick(chapter.key, ticked.names, written)}
          onMark={(id) => ticked.add([id])}
          onUnmark={ticked.remove}
        />
      ) : (
        <UnknownPlaceScreen />
      )}
    </Frame>
  );
}
