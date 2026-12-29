import type { TopicData } from "@mods/kit";
import { type ReactNode, useMemo, useRef, useState } from "react";
import type { Art, Paintings } from "../art/use-art.ts";
import { lightOf } from "../data/areas.ts";
import { pickups } from "../data/kinds.ts";
import { leftHere, readIcons, shown, withoutHints, withWells } from "../logic/icons.ts";
import { plain } from "../logic/words.ts";
import { Ground } from "../parts/forest.tsx";
import { Icon } from "../parts/icon.tsx";
import { drawnRooms, paintedRooms, type Pins } from "../parts/map-canvas.ts";
import { type MapControls, MapView } from "../parts/map-view.tsx";
import type { protocol } from "../protocol.ts";

type Topic<K extends keyof (typeof protocol)["topics"]> = TopicData<typeof protocol, K> | undefined;

interface Props {
  art: Art;
  paintings: Paintings;
  area: string;
  place: NonNullable<Topic<"place">>;
  world: Topic<"world">;
  seen: Topic<"seen">;
  icons: Topic<"icons">;
  goal: Topic<"goal">;
  have: Topic<"have">;
  /** Off: nothing here says more than the game's own map. */
  hints: boolean;
  onHints(on: boolean): void;
  /** One line of news over the map: a pause, silence, an unknown version. */
  note: ReactNode;
  /** The map's rooms can't be read in this version. */
  broken: boolean;
  dim: boolean;
}

const point = (x: number | undefined, y: number | undefined) => (x === undefined || y === undefined ? undefined : { x: x / 10, y: y / 10 });

/** The game's own map around Ori, and what is on it to pick up in the area Ori is in; with hints, all that is left there. */
export function MapScreen({ art, paintings, area, place, world, seen, icons, goal, have, hints, onHints, note, broken, dim }: Props) {
  const sheets = useMemo(
    () =>
      (world?.areas ?? []).flatMap(({ id, box: [left, bottom, right, top], rooms }) => {
        const now = seen?.areas.find((a) => a.id === id);
        if (!now || now.shut || !/[12]/.test(now.rooms)) return [];
        const shapes = rooms.map((r) => r.map((n) => n / 10));
        const box = { left: left / 10, bottom: bottom / 10, right: right / 10, top: top / 10 };
        return [{ id, shapes, seen: now.rooms, box }];
      }),
    [world, seen],
  );
  const pictures = useMemo(
    () =>
      sheets.flatMap(({ id, shapes, seen, box }) => {
        const painting = paintings.get(id);
        return (painting ? paintedRooms(painting, box, shapes, seen) : drawnRooms(lightOf(id), shapes, seen)) ?? [];
      }),
    [sheets, paintings],
  );
  const uncovered = useMemo(() => {
    const here = sheets.find((s) => s.id === area);
    return here?.shapes.filter((_, i) => here.seen[i] !== "0") ?? [];
  }, [sheets, area]);

  const [here, elsewhere] = useMemo(() => {
    const areas = icons?.areas.map(({ id, list }) => ({ id, icons: hints ? readIcons(list) : withoutHints(readIcons(list)) })) ?? [];
    return [areas.find((a) => a.id === area)?.icons, areas.flatMap((a) => (a.id === area ? [] : a.icons))];
  }, [icons, area, hints]);
  const left = useMemo(() => here && leftHere(here), [here]);
  const [choice, setChoice] = useState<{ area: string; kind: number; all: boolean }>();
  const now = choice?.area === area ? left?.find((l) => l.kind === choice.kind) : undefined;
  const all = now !== undefined && choice?.all === true;
  const soul = useMemo(() => point(place.soulX, place.soulY), [place.soulX, place.soulY]);
  const pins = useMemo((): Pins => {
    const wells = withWells(elsewhere, have?.wells.map((w) => w.at) ?? []);
    const dark = withWells(here ?? [], have?.wells.map((w) => w.at) ?? []).filter((i) => !(i.kind === 13 && !i.dark));
    return {
      icons: [...shown(wells, undefined, false), ...shown(dark, now?.kind, all)],
      goals: goal?.at.map(([x, y]) => ({ x: x / 10, y: y / 10 })) ?? [],
      soul,
      chosen: now !== undefined,
    };
  }, [here, elsewhere, have, goal, soul, now?.kind, all]);

  const [following, setFollowing] = useState(true);
  const controls = useRef<MapControls>(null);
  const ori = useMemo(() => point(place.x, place.y), [place.x, place.y]);
  const drawn = pictures.length > 0;
  const name = plain(world?.areas.find((a) => a.id === area)?.name);
  const next = plain(goal?.text);

  return (
    <>
      {drawn && (
        <MapView art={art} area={area} pictures={pictures} uncovered={uncovered} ori={ori} pins={pins} dim={dim} controls={controls} onFollow={setFollowing} />
      )}
      <header className="head">
        <h1 className="name shade">{name ?? (world ? "Unknown area" : "Map")}</h1>
        {(note ?? next) && <div className="shade mt-1 max-w-[420px] text-[16px] text-muted">{note ?? next}</div>}
      </header>
      {!drawn && (
        <div className="page grid place-content-center justify-items-center gap-3 text-center">
          <Icon art={art} texture="worldMapPlayerMarker" glyph="ori" className="h-[72px] w-[72px]" />
          <p className="shade">{broken ? "This version's map can't be read" : "Waiting for the map"}</p>
        </div>
      )}
      <footer>
        <Ground className="foot">
          {drawn && !following && (
            <button type="button" aria-label="Back to Ori" onClick={() => controls.current?.follow()} className="emblem absolute -top-20 left-3 !opacity-100">
              <Icon art={art} texture="worldMapPlayerMarker" glyph="ori" className="h-[34px] w-[34px]" />
            </button>
          )}
          {now && (
            <div className="relative flex min-h-touch items-center justify-between gap-2 px-2">
              <p className="shade">
                <b className="font-extrabold">{now.many}</b> ·{" "}
                {!hints ? "on your map" : now.known === now.left ? "all on your map" : `${now.known || "none"} of ${now.left} on your map`}
              </p>
              {!hints && <HintsOff onHints={onHints} />}
              {now.known < now.left && (
                <button
                  type="button"
                  onClick={() => setChoice({ area, kind: now.kind, all: !all })}
                  className="shade flex min-h-touch items-center gap-2 px-2 font-extrabold text-accent"
                >
                  <Icon art={art} glyph="eye" className="h-5 w-5" />
                  {all ? "Hide the rest" : "Show the rest"}
                </button>
              )}
            </div>
          )}
          {left && left.length === 0 && !hints && (
            <div className="relative grid h-[54px] place-items-center">
              <HintsOff onHints={onHints} />
            </div>
          )}
          {left && left.length === 0 && hints && <p className="name relative grid h-[54px] place-items-center text-accent">Nothing left here</p>}
          {left && left.length > 0 && (
            <div className={`relative flex items-center ${now ? "others" : ""}`}>
              <p className="w-[44px] shrink-0 pl-1 text-[16px] font-extrabold leading-[1.05] text-muted">{hints ? "Left here" : "On map"}</p>
              {pickups.map(({ kind, many, glyph, texture }) => {
                // Every kind keeps its place, so that a glance finds it again.
                const count = left.find((l) => l.kind === kind)?.left ?? 0;
                return (
                  <button
                    key={kind}
                    type="button"
                    disabled={!count}
                    aria-label={`${many}: ${count} ${hints ? "left" : "on your map"}`}
                    aria-pressed={now?.kind === kind}
                    onClick={() => setChoice(now?.kind === kind ? undefined : { area, kind, all: false })}
                    className={`kind text-[22px] font-extrabold ${count ? "" : "kind-none"}`}
                  >
                    <Icon art={art} texture={texture} glyph={glyph} className="h-[34px] w-[34px]" />
                    {count}
                  </button>
                );
              })}
            </div>
          )}
        </Ground>
      </footer>
    </>
  );
}

/** The same words whether or not there is more to find, so that they give nothing away. */
function HintsOff({ onHints }: { onHints(on: boolean): void }) {
  return (
    <button type="button" onClick={() => onHints(true)} className="shade min-h-touch px-2 text-[15px] text-muted">
      Hints are off. <span className="underline underline-offset-2">Turn on</span>
    </button>
  );
}
