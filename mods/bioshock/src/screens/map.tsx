import type { TopicData } from "@mods/kit";
import { type Box, middle, windowOf } from "../logic/map.ts";
import { useKept } from "../logic/kept.ts";
import { countOf, nowOf } from "../logic/goals.ts";
import { useRooms } from "../parts/art.tsx";
import type { protocol } from "../protocol.ts";
import { change, useSettings } from "../settings.ts";
import { GoalsSheet } from "./goals.tsx";

/**
 * The game's own map, with only the rooms the player has been in. Under it the goal; a tap opens all of them.
 * Texts that may be cut short have data-over: the check would take them at their full length.
 */
export function MapScreen({ place }: { place: TopicData<typeof protocol, "place"> }) {
  const { near, hints, goals: reading } = useSettings();
  const seen = place.room !== undefined && !place.seen.includes(place.room) ? [...place.seen, place.room] : place.seen;
  const { rooms, busy } = useRooms(seen);
  const own = place.room === undefined ? undefined : rooms.get(place.room);
  // some parts of a level have no drawing: "Near" then stays where the player came from
  const [last] = useKept("map.last", { map: place.map, room: "" });
  if (own && place.room !== undefined) Object.assign(last, { map: place.map, room: place.room });
  const view = windowOf(
    [...rooms.values()].map((r) => r.box),
    (own ?? rooms.get(last.map === place.map ? last.room : ""))?.box,
    near,
  );
  const now = nowOf(place.goals);
  const target = now?.room === undefined ? undefined : rooms.get(now.room);
  if ((!view && !busy) || reading) return <GoalsSheet place={place} hints={hints} onBack={view || busy ? () => change({ goals: false }) : undefined} />;

  const count = now && countOf(now);
  const scale = (view?.width ?? 0) / 440;
  return (
    <main className="relative h-full">
      <div className="glass absolute inset-x-[26px] bottom-[10px] top-[18px]" />
      <div data-clip className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="frame-lit absolute -inset-x-[9px] inset-y-0" />
      </div>
      <div data-clip className="absolute inset-x-[33px] bottom-[56px] top-[35px] overflow-hidden">
        {view && (
          <svg
            role="img"
            aria-label="Map"
            className="absolute inset-[9px] h-[calc(100%-18px)] w-[calc(100%-18px)] overflow-visible"
            viewBox={`${view.x} ${view.y} ${view.width} ${view.height}`}
          >
            {[...rooms].map(([name, room]) => name !== place.room && <path key={name} d={room.paths.join("")} className="room" />)}
            {own && <path key={place.room} d={own.paths.join("")} className="room-own" style={{ filter: glow(scale) }} />}
            {target && <Mark box={target.box} scale={scale} />}
          </svg>
        )}
      </div>
      <h1 className="on-glass pointer-events-none absolute inset-x-[88px] top-[3px] flex justify-center gap-3 font-display text-[24px] leading-[28px] portrait:inset-x-[64px]">
        <span data-over className="min-w-0 truncate">
          {place.title ?? "Map"}
        </span>
        {place.area !== undefined && place.area !== place.title && (
          <span data-over className="min-w-0 max-w-[58%] shrink-0 truncate text-neon">
            {place.area}
          </span>
        )}
      </h1>
      <button
        type="button"
        aria-label={near ? "Show the whole map" : "Show the map around me"}
        onClick={() => change({ near: !near })}
        className="knob absolute bottom-[70px] right-[36px] h-[48px] w-[48px] text-[17px] text-ink"
      >
        {near ? "All" : "Near"}
      </button>
      <button
        type="button"
        aria-label="Goals"
        onClick={() => change({ goals: true })}
        className="slip absolute inset-x-[40px] bottom-0 flex h-[60px] items-center gap-3 px-5 text-left"
      >
        <span data-clip data-over className="line-clamp-2 min-w-0 flex-1 text-[19px] font-semibold leading-[22px]">
          {now ? now.name : goalsWord(place.goals.length)}
        </span>
        {count && <b className="shrink-0 text-[19px]">{count}</b>}
        {place.goals.length > 1 && now && <span className="shrink-0 border-l border-black/30 pl-3 text-[17px] leading-[19px]">All {place.goals.length}</span>}
      </button>
    </main>
  );
}

/** Neon, as wide on the screen whatever the scale of the map. */
const glow = (scale: number) => `drop-shadow(0 0 ${4 * scale}px #ffa630) drop-shadow(0 0 ${11 * scale}px #ff8a10)`;

const goalsWord = (n: number) => (n === 0 ? "No goals right now" : `${n} open goals`);

/** Where the goal leads: a bolt of red, as in the game. */
function Mark({ box, scale }: { box: Box; scale: number }) {
  const { x, y } = middle(box);
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <path d="M0 -17L4.5 -5.5 17 -5 7.2 3 10.6 15 0 8 -10.6 15 -7.2 3 -17 -5 -4.5 -5.5Z" className="goal-mark" />
    </g>
  );
}
