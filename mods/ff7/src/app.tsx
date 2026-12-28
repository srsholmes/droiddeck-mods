import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { useLink, useTopic } from "./companion.ts";
import type { Party } from "./logic/advice.ts";
import { fromBase64 } from "./logic/bytes.ts";
import { placeName } from "./logic/places.ts";
import { progress } from "./logic/progress.ts";
import { readTables } from "./logic/tables.ts";
import { Rail, type TabKey } from "./parts/rail.tsx";
import { FightScreen } from "./screens/fight.tsx";
import { MapScreen } from "./screens/map.tsx";
import { StatusScreen } from "./screens/status.tsx";
import { TitleScreen } from "./screens/title.tsx";
import { WorldScreen } from "./screens/world.tsx";
import { useFaces, useNames } from "./state/game-art.ts";
import { useLastPainting, usePlaces } from "./state/keep.ts";
import { useScene } from "./state/scene.ts";

/** Picks the screen. Screens themselves live in src/screens, one file each. */
export function App() {
  const link = useLink();
  const hello = useTopic("hello");
  const mode = useTopic("mode");
  const kernel = useTopic("kernel");
  const party = useTopic("party");
  const bits = useTopic("vars")?.bits;
  const field = useTopic("field");
  const battle = useTopic("battle");
  const scene = useScene();

  const nameFile = useNames(hello?.files?.names);
  const faceFile = useFaces(hello?.files?.menu);
  const names = typeof nameFile === "object" ? nameFile : undefined;
  const faces = typeof faceFile === "object" ? faceFile : undefined;
  const tables = useMemo(() => kernel && readTables(kernel), [kernel]);
  const vars = useMemo(() => (bits ? fromBase64(bits) : undefined), [bits]);
  const painting = scene && typeof scene.painting !== "string" ? scene.painting : undefined;
  const place = party?.place && placeName(party.place);
  const places = usePlaces(field, party && { place, moment: party.moment }, mode?.mode === "field");
  const kept = useLastPainting(painting);

  const [tab, setTab] = useTab(mode?.mode === "battle" ? "fight" : "map", mode?.mode);

  const steps = progress({
    link,
    hello,
    mode,
    hasParty: !!party,
    painting: scene && (typeof scene.painting === "string" ? scene.painting : "ok"),
    names: hello && (typeof nameFile === "string" ? nameFile : nameFile ? "ok" : hello.files?.names ? undefined : "kernel2.bin was not found"),
  });

  if (link === "waiting" || link === "port_busy" || !hello) {
    const [title, text] =
      link === "port_busy"
        ? ["The link is taken", "Close other companion apps, then start the game again"]
        : ["Waiting for the game", "Start it on the top screen, with 7th Heaven"];
    return <TitleScreen title={title} text={text} steps={steps} kept={kept} />;
  }
  if (!hello.supported) {
    return (
      <TitleScreen
        title="This version is not supported yet"
        text={
          <>
            It needs the English game, started with 7th Heaven
            <span className="mt-1 block text-[15px]">
              Found {hello.exe}, entry {hello.entry}, {hello.checks} of {hello.checksOf} checks
            </span>
          </>
        }
        kept={kept}
      />
    );
  }

  const members = party?.members ?? [];
  const playing = mode?.inGame && party;
  const lead = members[0];
  return (
    <div className="relative h-full" style={{ "--window": windowColours(party) } as CSSProperties}>
      {tab === "about" ? (
        <StatusScreen steps={steps} painting={painting} />
      ) : !playing ? (
        <TitleScreen title="Ready" text="Load a save or start a new game" painting={painting} kept={kept} />
      ) : tab === "fight" ? (
        <FightScreen battle={battle} party={members} tables={tables} names={names} faces={faces} painting={painting} />
      ) : mode.mode === "world" ? (
        <WorldScreen painting={painting} />
      ) : (
        <MapScreen
          place={place}
          moment={party.moment}
          leader={{ name: lead?.name ?? "You", face: lead && faces?.[lead.id] }}
          field={field}
          scene={scene}
          vars={vars}
          names={names}
          places={places}
        />
      )}
      {(playing || tab === "about") && <Rail active={tab} onChange={setTab} />}
      {link === "stale" && <Lost />}
    </div>
  );
}

/** The game picks the tab; a tapped one holds until the game moves on to something else. */
function useTab(moment: TabKey, mode: string | undefined): [TabKey, (tab: TabKey) => void] {
  const [chosen, setChosen] = useState<{ tab?: TabKey; during: string | undefined }>({ during: mode });
  // forgotten for good, or it would be back in the next fight
  if (chosen.during !== mode) setChosen({ during: mode });
  return [(chosen.during === mode && chosen.tab) || moment, (next) => setChosen({ tab: next, during: mode })];
}

/** The player's own window colours. All black means the game has not set them yet. */
function windowColours(party: Party | undefined): string | undefined {
  const c = party?.window;
  if (!c || c.flat().every((v) => v === 0)) return undefined;
  const [ul, ur, ll, lr] = c.map(([r, g, b]) => `rgb(${r} ${g} ${b})`);
  return `linear-gradient(155deg, ${ul} 0%, ${ur} 40%, ${ll} 66%, ${lr} 100%)`;
}

function Lost() {
  const [since] = useState(() => Date.now() - 6000);
  const [now, setNow] = useState(since + 6000);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const s = Math.max(0, Math.round((now - since) / 1000));
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/65">
      <div className="window px-5 py-3 text-center">
        <b className="block text-2xl">
          No signal for {Math.floor(s / 60)}:{String(s % 60).padStart(2, "0")}
        </b>
        <span className="text-lg text-muted">What is behind this may be old</span>
      </div>
    </div>
  );
}
