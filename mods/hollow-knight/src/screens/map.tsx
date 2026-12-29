import { useMemo, useState } from "react";
import { useTopic } from "../companion.ts";
import { AREAS } from "../data/areas.ts";
import { Hud } from "../parts/hud.tsx";
import { advice } from "../logic/advice.ts";
import { live } from "../logic/live.ts";
import { spots } from "../logic/finds.ts";
import { Fleur } from "../parts/ornaments.tsx";
import type { Here, MapState } from "../protocol.ts";
import { places, useSettings } from "../settings.ts";
import { MapView } from "./map-view.tsx";

export function MapScreen() {
  const status = useTopic("status");
  const knight = live(status, "knight", useTopic("knight"));
  const here = live(status, "here", useTopic("here"));
  const map = live(status, "map", useTopic("map"));
  const finds = live(status, "finds", useTopic("finds"));
  const charms = live(status, "charms", useTopic("charms"));
  const settings = useSettings();
  const shown = { health: places.useOnPage("health"), geo: places.useOnPage("geo") };
  const [whole, setWhole] = useState(false);

  const seen = here?.x !== undefined && here.y !== undefined && (here.compass || !settings.compassOnly);
  const me = useMemo(() => (seen ? { x: here!.x!, y: here!.y! } : undefined), [seen, here?.x, here?.y]);
  const at = knight?.shade;
  const shade = useMemo(() => (at?.x !== undefined && at.y !== undefined ? { x: at.x, y: at.y } : undefined), [at?.x, at?.y]);
  const marks = useMemo(() => (settings.hints && finds && map ? spots(finds, map) : []), [settings.hints, finds, map]);
  const tip = advice(knight, finds, charms, settings.hints);
  const why = noMap(here, map, status?.parts.map === "off", settings.hints);
  const title = here?.area ?? AREAS[here?.zone ?? ""];

  return (
    <div className={`flex h-full flex-col ${knight && (shown.health || shown.geo) ? "" : "pt-2"}`}>
      {knight && <Hud knight={knight} {...shown} />}
      <div className="relative min-h-0 flex-1">
        {map?.hasMap && !why?.instead && <MapView map={map} zone={here?.zone} me={me} shade={shade} spots={marks} onWhole={setWhole} />}
        <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-col items-center">
          {title && !whole && <h1 className="px-3 pt-1 text-center font-display text-[27px] font-semibold leading-tight">{title}</h1>}
          {!whole && <Fleur className="w-40" />}
        </div>
        {why && (
          <p className={`absolute inset-x-0 mx-auto max-w-[27ch] text-center text-xl text-ink ${why.instead ? "top-[42%]" : "top-16 text-muted"}`}>
            {why.text}
          </p>
        )}
        {tip && (
          <p
            className={`pointer-events-none absolute inset-x-0 bottom-0 px-3 text-center portrait:px-16 text-[19px] leading-snug ${tip.tone === "danger" ? "text-ink" : "text-accent"}`}
          >
            {tip.text}
          </p>
        )}
      </div>
    </div>
  );
}

/** Why there is no map, or not all of it. instead: nothing useful to draw. */
function noMap(here: Here | undefined, map: MapState | undefined, off: boolean, hints: boolean): { text: string; instead: boolean } | undefined {
  if (off) return { text: "The map could not be read in this version of the game. See Setup.", instead: true };
  if (!map) return { text: "Reading the map…", instead: true };
  if (here && !here.mappable) return { text: "This place is on no map.", instead: true };
  if (!map.hasMap) return { text: `You have no map yet.${hints ? " Follow the humming and the loose paper." : ""}`, instead: true };
  if (here?.zone && !map.zones.includes(here.zone)) return { text: "No map of this area yet.", instead: false };
  return undefined;
}
