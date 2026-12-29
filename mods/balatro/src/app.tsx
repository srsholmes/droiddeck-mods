import { LinkGate, Notice, Tabs, UNSUPPORTED } from "@mods/ui";
import { useState } from "react";
import { useLink, useTopic } from "./companion.ts";
import { TopLine } from "./parts/top-line.tsx";
import { DeckScreen } from "./screens/deck.tsx";
import { HandsScreen } from "./screens/hands.tsx";
import { ScoreScreen } from "./screens/score.tsx";
import { LOG, SetupScreen } from "./screens/setup.tsx";
import { useSettings } from "./settings.ts";

const TABS = [
  { key: "score", label: "Score" },
  { key: "deck", label: "Deck" },
  { key: "hands", label: "Hands" },
  { key: "setup", label: "Setup" },
] as const;
type Key = (typeof TABS)[number]["key"];

/** Picks the screen. Screens themselves live in src/screens, one file each. */
export function App() {
  const link = useLink();
  const table = useTopic("table");
  const [tab, setTab] = useState<Key>("score");
  return (
    <LinkGate link={link} game="Balatro" log={LOG}>
      <div className="flex h-full flex-col">
        {table?.active && <TopLine table={table} />}
        <div className="min-h-0 flex-1">{tab === "setup" ? <SetupScreen /> : <Playing tab={tab} />}</div>
        <Tabs tabs={TABS} active={tab} onChange={setTab} />
      </div>
    </LinkGate>
  );
}

function Playing({ tab }: { tab: Exclude<Key, "setup"> }) {
  const status = useTopic("status");
  const table = useTopic("table");
  const score = useTopic("score");
  const deck = useTopic("deck");
  const hands = useTopic("hands");
  const { calculator } = useSettings();
  if (status?.stage === "unsupported") return <Notice {...UNSUPPORTED} />;
  if (!table?.active) return <Notice title="No run yet" text="Start or continue a run and it will show up here." />;
  if (tab === "deck" && deck) return <DeckScreen deck={deck} />;
  if (tab === "hands" && hands) return <HandsScreen hands={hands.list} />;
  if (tab !== "score") return <Notice title="Nothing read yet" text="The game has not sent this. Setup names the log that says why." />;
  if (!calculator) return <Notice title="The calculator is off" text="Turn it on in Setup to see what the cards you select will score." />;
  if (status?.score === false) return <Notice title="The calculator has stopped" text="The game goes on without it. Start the game again to try once more." />;
  return <ScoreScreen score={score ?? { cards: [] }} table={table} />;
}
