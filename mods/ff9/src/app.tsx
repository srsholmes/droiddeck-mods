import { useEffect, useRef, useState } from "react";
import { useOtherVersion } from "@mods/kit/react";
import { SilenceNote } from "@mods/ui";
import { ArtProvider } from "./art/index.tsx";
import { useLink, useTopic } from "./companion.ts";
import { hold } from "./logic/fight.ts";
import { Rail, type Tab } from "./parts/rail.tsx";
import type { Battle } from "./protocol.ts";
import { AbilitiesScreen } from "./screens/abilities.tsx";
import { BattleScreen } from "./screens/battle.tsx";
import { BoostersScreen } from "./screens/boosters.tsx";
import { NowScreen } from "./screens/now.tsx";
import { SetupScreen } from "./screens/setup.tsx";
import { TitleScreen } from "./screens/title.tsx";
import { WaitingScreen } from "./screens/waiting.tsx";
import { useFound } from "./state/found.ts";

/** Picks the screen. Screens themselves live in src/screens, one file each. */
export function App() {
  return (
    <ArtProvider>
      <Screens />
    </ArtProvider>
  );
}

function Screens() {
  const link = useLink();
  const heard = useTopic("hello") !== undefined;
  const otherVersion = useOtherVersion();
  const found = useFound(link === "waiting");
  const [tab, setTab] = useState<Tab>("now");
  const battle = useHeldFight();
  const turn = useTurn();
  const party = useTopic("party");
  const status = useTopic("status");
  const boosted = useBoosted();
  const fighting = battle !== undefined;
  // A tapped tab holds until the next fight.
  useEffect(() => {
    if (fighting) setTab("now");
  }, [fighting]);

  if (link === "waiting" || link === "port_busy" || otherVersion || !heard) return <WaitingScreen link={link} found={found} />;

  return (
    <div className="relative flex h-full">
      <div className={`relative min-w-0 flex-1 ${link === "stale" ? `brightness-50 grayscale ${tab === "boost" ? "pointer-events-none" : ""}` : ""}`}>
        {tab === "setup" ? (
          <SetupScreen />
        ) : tab === "boost" ? (
          <BoostersScreen />
        ) : tab === "now" && fighting ? (
          <BattleScreen battle={battle} turn={turn} />
        ) : !party || status?.party === "off" || status?.screen === "title" ? (
          <TitleScreen {...(status && { status })} />
        ) : tab === "party" ? (
          <AbilitiesScreen members={party.members} />
        ) : (
          <NowScreen members={party.members} />
        )}
      </div>
      <Rail tab={tab} onChange={setTab} boosted={boosted} />
      <SilenceNote link={link} className="absolute inset-x-0 bottom-0 z-20 bg-danger p-2 text-center text-[21px]" />
    </div>
  );
}

/** Something is switched on that makes the game easier or faster. */
const useBoosted = () => (useTopic("boosters")?.on.length ?? 0) > 0;

/** The running fight, with the last enemies while the game hides them; undefined outside fights. */
function useHeldFight(): Battle | undefined {
  const battle = useTopic("battle");
  const last = useRef<Battle>(undefined);
  last.current = battle?.active ? hold(last.current, battle) : undefined;
  return last.current;
}

/** Between two people the game closes one menu and opens the next: this long nothing changes on the page. */
const TURN_GAP_MS = 600;

/** Whose turn it is, by character number; undefined while the game asks nobody. */
function useTurn(): number | undefined {
  const who = useTopic("turn")?.who;
  const [held, setHeld] = useState(who);
  useEffect(() => {
    if (who !== undefined) return setHeld(who);
    const wait = setTimeout(() => setHeld(undefined), TURN_GAP_MS);
    return () => clearTimeout(wait);
  }, [who]);
  return who ?? held;
}
