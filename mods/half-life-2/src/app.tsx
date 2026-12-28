import { useEffect, useState } from "react";
import { useLink, useTopic } from "./companion.ts";
import { chapterOf, isMenuMap } from "./data/chapters.ts";
import { useRemembered } from "./logic/memory.ts";
import { Frame, type TabKey } from "./parts/frame.tsx";
import { AMMO } from "./protocol.ts";
import { ChapterScreen } from "./screens/chapter.tsx";
import { LOW_HEALTH, SuitScreen } from "./screens/suit.tsx";
import { WaitingScreen } from "./screens/waiting.tsx";

/** Picks the screen. Screens themselves live in src/screens, one file each. */
export function App(start: { tab: TabKey; hint: boolean; seen: readonly string[] }) {
  const link = useLink();
  const reading = useTopic("reading");
  const vitals = useTopic("vitals");
  const ammo = useTopic("ammo");
  const place = useTopic("place");
  const written = useTopic("found")?.caches ?? [];
  const [tab, setTab] = useState(start.tab);
  const seen = useRemembered("ammo-seen");
  const ticked = useRemembered("caches-ticked");

  const carried = AMMO.filter((a) => (ammo?.stock[a] ?? 0) > 0 || start.seen.includes(a)).join();
  useEffect(() => {
    seen.add(carried ? carried.split(",") : []);
  }, [carried]);

  const steps = { log: link !== "waiting", loop: reading?.loop === true, player: reading?.player === true };
  if (link === "waiting" || link === "port_busy")
    return <WaitingScreen title="Waiting for Half-Life 2" text="Start the game with this companion turned on." steps={steps} />;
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
  const frame = { place: chapter?.painting ?? 1, stale: link === "stale", tab, onTab: setTab };
  if (tab === "suit")
    return (
      <Frame {...frame} danger={vitals.health < LOW_HEALTH}>
        <SuitScreen vitals={vitals} ammo={ammo} seen={new Set([...seen.names, ...(carried ? carried.split(",") : [])])} />
      </Frame>
    );
  return (
    <Frame {...frame}>
      {place && chapter ? (
        <ChapterScreen
          chapter={chapter}
          startOpen={start.hint}
          map={place.map}
          at={place.at}
          found={new Set([...written, ...ticked.names])}
          onMark={(id) => ticked.add([id])}
          onUnmark={ticked.remove}
        />
      ) : (
        <div className="glass m-auto max-w-[26rem] p-6 text-center">
          <h1 className="text-[1.6rem] font-light">I do not know this place</h1>
          <p className="mt-2 text-[1.05rem] text-muted">
            Chapters and caches cover Half-Life 2 itself, not the Episodes or Lost Coast. The Suit page still works.
          </p>
        </div>
      )}
    </Frame>
  );
}
