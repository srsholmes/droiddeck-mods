import type { TopicData } from "@mods/kit";
import { type ReactNode, useMemo, useRef, useState } from "react";
import type { Art } from "../art/use-art.ts";
import { areas } from "../data/areas.ts";
import { pickups } from "../data/kinds.ts";
import { leftHere, readIcons, shown, withoutHints } from "../logic/icons.ts";
import { Icon } from "../parts/icon.tsx";
import { type MapControls, MapView } from "../parts/map-view.tsx";
import type { protocol } from "../protocol.ts";

type Topic<K extends keyof (typeof protocol)["topics"]> = TopicData<typeof protocol, K>;

interface Props {
  art: Art;
  area: number;
  place: Topic<"place">;
  outline: Topic<"outline"> | undefined;
  rooms: Topic<"rooms"> | undefined;
  icons: Topic<"icons"> | undefined;
  /** Off: nothing here says more than the game's own map. */
  hints: boolean;
  onHints(on: boolean): void;
  /** The painting is on its way. */
  painting: boolean;
  /** One line of news over the map: a pause, silence, an unknown version. */
  note: ReactNode;
  dim: boolean;
}

const NO_ROOMS: number[][] = [];

/** The area Ori is in, as the game's own map would show it, and what is on it to pick up; with hints, all that is left here. */
export function MapScreen({ art, area, place, outline, rooms, icons, hints, onHints, painting, note, dim }: Props) {
  // A message can still be about the area before this one.
  const shapes = useMemo(() => (outline?.area === area ? outline.rooms.map((r) => r.map((n) => n / 10)) : NO_ROOMS), [outline, area]);
  const seen = rooms?.area === area ? rooms.seen : "";
  const known = useMemo(() => {
    const every = icons?.area === area ? readIcons(icons.list, shapes, seen) : undefined;
    return every && !hints ? withoutHints(every) : every;
  }, [icons, area, shapes, seen, hints]);
  const left = useMemo(() => known && leftHere(known), [known]);

  const [choice, setChoice] = useState<{ area: number; row: number; all: boolean }>();
  const now = choice?.area === area ? left?.find((l) => l.row === choice.row) : undefined;
  const all = now !== undefined && choice?.all === true;
  const pins = useMemo(() => shown(known ?? [], now?.row, all), [known, now?.row, all]);
  const [following, setFollowing] = useState(true);
  const controls = useRef<MapControls>(null);
  const ori = useMemo(() => (place.x !== undefined && place.y !== undefined ? { x: place.x, y: place.y } : undefined), [place.x, place.y]);
  const drawn = shapes.length > 0 && seen !== "";

  return (
    <>
      {drawn && (
        <MapView
          art={art}
          area={area}
          rooms={shapes}
          seen={seen}
          ori={ori}
          icons={pins}
          chosen={now !== undefined}
          dim={dim}
          controls={controls}
          onFollow={setFollowing}
        />
      )}
      <header className="pointer-events-none absolute left-4 right-[72px] top-3">
        <h1 className="name shade">{areas[area]?.name ?? "Unknown area"}</h1>
        {(note ?? (painting ? "The painting is being prepared" : undefined)) && (
          <div className="shade mt-1 text-[16px] text-muted">{note ?? "The painting is being prepared"}</div>
        )}
      </header>
      {!drawn && (
        <div className="page grid place-content-center justify-items-center gap-3 text-center">
          <Icon art={art} texture="worldMapPlayerMarker" glyph="ori" className="h-[72px] w-[72px]" />
          <p className="shade">Waiting for this area's map</p>
        </div>
      )}
      <footer className="foot">
        {drawn && !following && (
          <button type="button" aria-label="Back to Ori" onClick={() => controls.current?.follow()} className="emblem absolute -top-10 left-3 !opacity-100">
            <Icon art={art} texture="worldMapPlayerMarker" glyph="ori" className="h-[34px] w-[34px]" />
          </button>
        )}
        {now && (
          <div className="mx-auto flex min-h-touch max-w-[440px] items-center justify-between gap-2 px-2">
            <p className="shade">
              <b className="font-extrabold">{pickups[now.row]!.many}</b> ·{" "}
              {!hints ? "on your map" : now.known === now.left ? "all on your map" : `${now.known} of ${now.left} on your map`}
            </p>
            {!hints && <HintsOff onHints={onHints} />}
            {now.known < now.left && (
              <button
                type="button"
                onClick={() => setChoice({ area, row: now.row, all: !all })}
                className="shade flex min-h-touch items-center gap-2 px-2 font-extrabold text-accent"
              >
                <Icon art={art} glyph="eye" className="h-5 w-5" />
                {all ? "Hide the rest" : "Show the rest"}
              </button>
            )}
          </div>
        )}
        {left && left.length === 0 && !hints && (
          <div className="flex h-[52px] items-center justify-center">
            <HintsOff onHints={onHints} />
          </div>
        )}
        {left && left.length === 0 && hints && <p className="name shade grid h-[60px] place-items-center text-accent">Nothing left here</p>}
        {left && left.length > 0 && (
          <div className={`flex justify-center pb-1 ${now ? "others" : ""}`}>
            {left.map((l) => {
              const kind = pickups[l.row]!;
              return (
                <button
                  key={l.row}
                  type="button"
                  aria-label={`${kind.many}: ${l.left} ${hints ? "left" : "on your map"}`}
                  aria-pressed={now?.row === l.row}
                  onClick={() => setChoice(now?.row === l.row ? undefined : { area, row: l.row, all: false })}
                  className="kind shade text-[20px] font-extrabold"
                >
                  <Icon art={art} texture={kind.texture} glyph={kind.glyph} className="h-[28px] w-[28px]" />
                  {l.left}
                </button>
              );
            })}
          </div>
        )}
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
