import { LinkGate, Notice } from "@mods/ui";
import { useLink, useTopic } from "./companion.ts";
import { RunScreen } from "./screens/run.tsx";

/** Picks the screen. Screens themselves live in src/screens, one file each. */
export function App() {
  const link = useLink();
  const run = useTopic("run");
  return (
    <LinkGate link={link} game="Final Fantasy VI">
      {run?.active ? <RunScreen run={run} /> : <Notice title="No run yet" text="Start a run and it will show up here." />}
    </LinkGate>
  );
}
