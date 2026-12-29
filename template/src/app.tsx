import { LinkGate, Notice, Tabs, UNSUPPORTED } from "@mods/ui";
import { useState } from "react";
import { useLink, useTopic } from "./companion.ts";
import { RunScreen } from "./screens/run.tsx";
import { LOG, SetupScreen } from "./screens/setup.tsx";

const TABS = [
  { key: "run", label: "Run" },
  { key: "setup", label: "Setup" },
] as const;

/** Picks the screen. Screens themselves live in src/screens, one file each. */
export function App() {
  const link = useLink();
  const run = useTopic("run");
  const hello = useTopic("hello");
  const stage = useTopic("status")?.stage;
  const [tab, setTab] = useState<(typeof TABS)[number]["key"]>("run");
  return (
    <LinkGate link={link} game="My Game" log={LOG}>
      <div className="flex h-full flex-col">
        <div className="min-h-0 flex-1">
          {tab === "setup" ? (
            <SetupScreen hello={hello} stage={stage} />
          ) : stage === "unsupported" ? (
            <Notice {...UNSUPPORTED} />
          ) : stage === "stopped" ? (
            <Notice
              title="The mod has stopped"
              text="The game goes on without it. Setup names the log file that says why. Start the game again to try once more."
            />
          ) : run?.active ? (
            <RunScreen run={run} />
          ) : (
            <Notice title="No run yet" text="Start a run and it will show up here." />
          )}
        </div>
        <Tabs tabs={TABS} active={tab} onChange={setTab} />
      </div>
    </LinkGate>
  );
}
