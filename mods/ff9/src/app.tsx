import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Notice } from "@mods/ui";
import { ArtProvider, usePicture } from "./art.tsx";
import { useLink, useTopic } from "./companion.ts";
import { hold } from "./logic/fight.ts";
import type { Battle } from "./protocol.ts";
import { AbilitiesScreen } from "./screens/abilities.tsx";
import { BattleScreen } from "./screens/battle.tsx";
import { MoreScreen } from "./screens/more.tsx";
import { NowScreen } from "./screens/now.tsx";
import { TitleScreen } from "./screens/title.tsx";
import { WaitingScreen } from "./screens/waiting.tsx";
import { useGone } from "./use-gone.ts";
import { useFound } from "./use-found.ts";

type Tab = "now" | "party" | "more";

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
  const gone = useGone(link === "waiting");
  const found = useFound(link === "waiting");
  const [tab, setTab] = useState<Tab>("now");
  const battle = useHeldFight();
  const turn = useTurn();
  const party = useTopic("party");
  const status = useTopic("status");
  const fighting = battle !== undefined;
  // A tapped tab holds until the next fight.
  useEffect(() => {
    if (fighting) setTab("now");
  }, [fighting]);

  if (link === "port_busy") return <Notice title="Another app is using this companion's port" text="Close other companion apps, then restart the game." />;
  if (!heard || gone) return <WaitingScreen found={found} />;

  const lost = link !== "connected";
  return (
    <div className="relative flex h-full">
      <div className={`relative min-w-0 flex-1 ${lost ? "brightness-50 grayscale" : ""}`}>
        {tab === "more" ? (
          <MoreScreen />
        ) : tab === "now" && fighting ? (
          <BattleScreen battle={battle} turn={turn} />
        ) : !party || status?.screen === "title" ? (
          <TitleScreen {...(status && { status })} />
        ) : tab === "party" ? (
          <AbilitiesScreen members={party.members} />
        ) : (
          <NowScreen members={party.members} />
        )}
      </div>
      <Rail tab={tab} onChange={setTab} />
      {lost && <p className="absolute inset-x-0 bottom-0 z-20 bg-danger p-2 text-center text-[21px]">Lost the game, trying again</p>}
    </div>
  );
}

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

const TABS: { key: Tab; label: string; file: string }[] = [
  { key: "now", label: "Now", file: "now.png" },
  { key: "party", label: "Party", file: "party.png" },
  { key: "more", label: "More", file: "" },
];

function Rail({ tab, onChange }: { tab: Tab; onChange: (tab: Tab) => void }) {
  const stone = usePicture("stone.png");
  return (
    <nav
      className="rail z-10 flex w-[73px] shrink-0 flex-col border-l-2 border-[#8f9a99]"
      style={stone ? ({ "--texture": `url("${stone}")` } as CSSProperties) : undefined}
    >
      {TABS.map((t) => (
        <RailButton key={t.key} label={t.label} file={t.file} on={t.key === tab} onClick={() => onChange(t.key)} />
      ))}
    </nav>
  );
}

/** The game has no icon for this tab. */
const Gear = () => (
  <svg aria-hidden viewBox="0 0 24 24" className="h-9 w-9 fill-none stroke-current" strokeWidth="2.4" strokeLinecap="round">
    <circle cx="12" cy="12" r="3.4" />
    <circle cx="12" cy="12" r="7" />
    <path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2" />
  </svg>
);

function RailButton({ label, file, on, onClick }: { label: string; file: string; on: boolean; onClick: () => void }) {
  const picture = usePicture(file);
  return (
    <button
      type="button"
      aria-current={on ? "page" : undefined}
      onClick={onClick}
      className="flex flex-1 flex-col items-center justify-center gap-2 border-b-2 border-t border-b-black border-t-[#7d8786] text-[20px] text-[#b4bab8]"
    >
      {!file && <Gear />}
      {picture && <img src={picture} alt="" className={`h-10 w-11 object-contain ${on ? "" : "opacity-60"}`} />}
      {label}
    </button>
  );
}
