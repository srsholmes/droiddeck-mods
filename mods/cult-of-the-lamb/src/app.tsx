import { LinkGate } from "@mods/ui";
import { useState } from "react";
import { ArtProvider } from "./art/pictures.tsx";
import { useLink, useTopic } from "./companion.ts";
import { current, missing } from "./logic/current.ts";
import { moved, START, tapped, type TabKey } from "./logic/tabs.ts";
import { Frame, Wall } from "./parts/frame.tsx";
import { CrusadeScreen } from "./screens/crusade.tsx";
import { CultScreen } from "./screens/cult.tsx";
import { FlockScreen } from "./screens/flock.tsx";
import { RestingScreen } from "./screens/resting.tsx";
import { LOG, SetupScreen } from "./screens/setup.tsx";
import { useSettings } from "./settings.ts";

/** What else a tab draws. */
const HERE = {
  cult: [
    ["flock", "Followers"],
    ["stores", "Stores"],
  ],
  crusade: [["map", "The map"]],
} as const;

/** Picks the screen. Screens themselves live in src/screens, one file each. */
export function App() {
  return (
    <ArtProvider>
      <Wall>
        <LinkGate link={useLink()} game="Cult of the Lamb" log={LOG}>
          <Screens />
        </LinkGate>
      </Wall>
    </ArtProvider>
  );
}

function Screens() {
  const status = useTopic("status");
  const crusade = useTopic("crusade");
  const { follow } = useSettings();
  const [choice, setChoice] = useState(START);
  const [open, setOpen] = useState<{ load: number | undefined; id: number }>();
  const crusading = current(crusade, "crusade", status)?.active === true;
  const now = moved(choice, crusading, follow);
  if (now !== choice) setChoice(now);
  const show = (tab: TabKey, follower?: number) => {
    setOpen(follower === undefined ? undefined : { load: status?.load, id: follower });
    setChoice(tapped(now, tab));
  };
  return (
    <Frame tab={now.tab} onTab={show}>
      {now.tab === "setup" ? (
        <SetupScreen />
      ) : (
        <Playing tab={now.tab} open={open?.load === status?.load ? open?.id : undefined} onFollower={(id) => show("flock", id)} />
      )}
    </Frame>
  );
}

function Playing({ tab, open, onFollower }: { tab: Exclude<TabKey, "setup">; open: number | undefined; onFollower: (id?: number) => void }) {
  const status = useTopic("status");
  const cult = current(useTopic("cult"), "cult", status);
  const flock = current(useTopic("flock"), "flock", status);
  const stores = current(useTopic("stores"), "stores", status);
  const crusade = current(useTopic("crusade"), "crusade", status);
  const map = current(useTopic("map"), "map", status);
  if (status?.stage !== "playing") return <RestingScreen stage={status?.stage} />;
  if (status.parts[tab] === "off") return <RestingScreen stage="playing" off />;
  if (tab === "cult" && cult) return <CultScreen cult={cult} flock={flock} stores={stores} off={missing(HERE.cult, status)} onFollower={onFollower} />;
  if (tab === "flock" && flock) return <FlockScreen list={flock.list} open={open} onOpen={onFollower} />;
  if (tab === "crusade" && crusade)
    return crusade.active ? (
      <CrusadeScreen crusade={crusade} map={map?.nodes ?? []} off={missing(HERE.crusade, status)} />
    ) : (
      <RestingScreen stage="playing" home />
    );
  return <RestingScreen stage="playing" />;
}
