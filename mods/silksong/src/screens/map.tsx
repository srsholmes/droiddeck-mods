import { live } from "@mods/hollow/live";
import { useBlank } from "../art/pictures.tsx";
import { useEffect, useMemo, useState } from "react";
import { useTopic } from "../companion.ts";
import { Hud } from "../parts/hud.tsx";
import type { Line } from "../logic/line.ts";
import { LineUnderMap } from "../parts/line.tsx";
import { Fleur } from "../parts/ornaments.tsx";
import type { Here, MapState } from "../protocol.ts";
import { places, useSettings } from "../settings.ts";
import { MapView } from "./map-view.tsx";

/** @param onLine The line was tapped. What is on the map itself is shown here. */
export function MapScreen({ line, onLine }: { line: Line | undefined; onLine: (line: Line) => void }) {
  const status = useTopic("status");
  const hornet = live(status, "hornet", useTopic("hornet"));
  const here = live(status, "here", useTopic("here"));
  const said = live(status, "map", useTopic("map"));
  const blank = useBlank();
  // An empty drawing would still count as part of the map, for its size and for where a name goes.
  const map = useMemo(() => said && { ...said, rooms: said.rooms.filter((r) => !blank(r.pic)) }, [said, blank]);
  const settings = useSettings();
  const shown = { health: places.useOnPage("health"), money: places.useOnPage("money") };
  const [whole, setWhole] = useState(false);
  const [look, setLook] = useState<{ x: number; y: number }>();

  const seen = here?.x !== undefined && here.y !== undefined && (here.compass || !settings.compassOnly);
  const me = useMemo(() => (seen ? { x: here!.x!, y: here!.y! } : undefined), [seen, here?.x, here?.y]);
  const at = hornet?.cocoon;
  const cocoon = useMemo(() => (at?.x !== undefined && at.y !== undefined ? { x: at.x, y: at.y } : undefined), [at?.x, at?.y]);
  // Fetched, or left somewhere else.
  useEffect(() => setLook(undefined), [cocoon]);
  const why = noMap(here, map, status?.parts.map === "off");
  const title = here?.area;

  return (
    <div className={`flex h-full flex-col ${hornet && (shown.health || shown.money) ? "" : "pt-2"}`}>
      {hornet && <Hud hornet={hornet} {...shown} />}
      <div className="relative min-h-0 flex-1">
        {map?.hasMap && !why?.instead && (
          <MapView map={map} zone={here?.zone} me={me} cocoon={cocoon} onWhole={setWhole} look={look} onBack={() => setLook(undefined)} />
        )}
        <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-col items-center">
          {title && !whole && <h1 className="px-3 pt-1 text-center font-display text-[27px] font-semibold leading-tight">{title}</h1>}
          {title && !whole && <Fleur className="w-40" />}
        </div>
        {why && (
          <p
            className={`pointer-events-none absolute inset-x-0 mx-auto max-w-[27ch] text-center text-xl text-ink ${why.instead ? "top-[42%]" : "top-16 text-muted"}`}
          >
            {why.text}
          </p>
        )}
        <LineUnderMap
          line={line}
          onClick={(tapped) => {
            if (tapped.to === "cocoon") setLook(cocoon && { ...cocoon });
            onLine(tapped);
          }}
        />
      </div>
    </div>
  );
}

/** Why there is no map, or not all of it. instead: nothing useful to draw. */
function noMap(here: Here | undefined, map: MapState | undefined, off: boolean): { text: string; instead: boolean } | undefined {
  if (off) return { text: "The map could not be read in this version of the game. See Setup.", instead: true };
  if (!map) return { text: "Reading the map…", instead: true };
  if (here && !here.mappable) return { text: "This place is on no map.", instead: true };
  if (!map.hasMap) return { text: "You have no map yet.", instead: true };
  if (here?.zone && !map.zones.includes(here.zone)) return { text: "No map of this area yet.", instead: false };
  return undefined;
}
