import { useMemo, useState, type CSSProperties } from "react";
import { useOtherVersion } from "@mods/kit/react";
import { UNSUPPORTED } from "@mods/ui";
import { useLink, useTopic } from "./companion.ts";
import type { Party } from "./logic/advice.ts";
import { namesInUse } from "./logic/archive.ts";
import { fromBase64 } from "./logic/bytes.ts";
import { placeName } from "./logic/places.ts";
import { progress } from "./logic/progress.ts";
import { readTables } from "./logic/tables.ts";
import { Rail, type TabKey } from "./parts/rail.tsx";
import { Silence } from "./parts/silence.tsx";
import { BoostScreen } from "./screens/boost.tsx";
import { FightScreen } from "./screens/fight.tsx";
import { MapScreen } from "./screens/map.tsx";
import { SetupScreen } from "./screens/setup.tsx";
import { TitleScreen } from "./screens/title.tsx";
import { WaitingScreen } from "./screens/waiting.tsx";
import { WorldScreen } from "./screens/world.tsx";
import { useFaces, useNames } from "./state/game-art.ts";
import { useLastPainting, usePlaces } from "./state/keep.ts";
import { useScene } from "./state/scene.ts";

/** Picks the screen. Screens themselves live in src/screens, one file each. */
export function App() {
  const link = useLink();
  const otherVersion = useOtherVersion();
  const hello = useTopic("hello");
  const mode = useTopic("mode");
  const kernel = useTopic("kernel");
  const sentNames = useTopic("names");
  const party = useTopic("party");
  const bits = useTopic("vars")?.bits;
  const field = useTopic("field");
  const battle = useTopic("battle");
  const boosters = useTopic("boosters");
  const scene = useScene();

  const nameFile = useNames(hello?.files?.names);
  const faceFile = useFaces(hello?.files?.menu);
  const inUse = useMemo(() => sentNames && namesInUse(sentNames), [sentNames]);
  const names = inUse ?? (typeof nameFile === "object" ? nameFile : undefined);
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
    names: hello && (names ? "ok" : typeof nameFile === "string" ? nameFile : hello.files?.names ? undefined : "kernel2.bin was not found"),
  });

  if (link === "waiting" || link === "port_busy" || otherVersion || !hello) return <WaitingScreen link={link} steps={steps} kept={kept} />;
  if (!hello.supported) {
    return (
      <TitleScreen
        title={UNSUPPORTED.title}
        text={
          <>
            {UNSUPPORTED.text} It needs the English game, started with 7th Heaven.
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
  // Not "voice": FFNx has that on from the start.
  const boosted = (boosters?.speed ?? 1) !== 1 || !!boosters?.on.some((name) => name !== "voice");
  return (
    <div className="relative h-full" style={{ "--window": windowColours(party) } as CSSProperties}>
      {tab === "about" ? (
        <SetupScreen steps={steps} painting={painting} />
      ) : !playing ? (
        <TitleScreen title="Ready" text="Load a save or start a new game" painting={painting} kept={kept} />
      ) : tab === "boost" ? (
        <BoostScreen boosters={boosters} painting={painting} />
      ) : tab === "fight" ? (
        <FightScreen battle={battle} party={members} tables={tables} names={names} faces={faces} painting={painting} />
      ) : mode.world ? (
        <WorldScreen painting={painting} />
      ) : (
        <MapScreen
          place={place}
          moment={party.moment}
          gil={party.gil}
          leader={{ name: lead?.name ?? "You", face: lead && faces?.[lead.id] }}
          field={field}
          scene={scene}
          vars={vars}
          names={names}
          places={places}
        />
      )}
      {(playing || tab === "about") && <Rail active={tab} boosted={boosted} onChange={setTab} />}
      {link === "stale" && <Silence />}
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

/** The player's own window colours, once the game has set them. */
function windowColours(party: Party | undefined): string | undefined {
  const c = party?.window;
  if (!c) return undefined;
  const [ul, ur, ll, lr] = c.map(([r, g, b]) => `rgb(${r} ${g} ${b})`);
  return `linear-gradient(155deg, ${ul} 0%, ${ur} 40%, ${ll} 66%, ${lr} 100%)`;
}
