import { bearing, compass, dollars, metres, distance, target, time, type Blip, type Group, type Player, type Road, type Status } from "@mods/gta-de";
import { Bar, MapView, Stars, useRoute } from "@mods/gta-de/react";
import { useState } from "react";
import { SPRAY } from "../data/blips.ts";
import { LABELS, SKETCH, STYLE } from "../data/world.ts";
import { findMarker, marker, targetColour, targetName } from "../logic/markers.ts";
import { START, step, ZOOMS } from "../logic/zoom.ts";

/** Kind of blip the game hides during a mission: whoever has the next one. */
const CONTACT = 5;
const INSET = { top: 78, right: 72, bottom: 92, left: 26 };

interface Props {
  me?: Player;
  status?: Status;
  blips: Blip[];
  finds: Group[];
  road: Road;
  /** The player wants to be told where to go with the police behind. */
  hints: boolean;
}

/** The whole map with you on it, and one place to go. */
export function MapScreen({ me, status, blips, finds, road, hints }: Props) {
  const [zoom, setZoom] = useState(START);
  const [look, setLook] = useState<{ x: number; y: number }>();
  const shown = status?.mission ? blips.filter((b) => b.kind !== CONTACT) : blips;
  const goal = me && target(shown, me, status?.wanted, SPRAY, hints);
  const route = useRoute(me, goal);
  const now = road.live ? status : undefined; // old numbers must not look live
  const wanted = now?.wanted ?? 0;
  return (
    <main className="relative h-full" data-clip>
      <div className={`absolute inset-0 ${road.live ? "" : "opacity-60 saturate-50"}`}>
        <MapView
          style={STYLE}
          world={3000}
          me={me}
          blips={shown.map(marker)}
          finds={finds.flatMap((g) => g.items.map(([x, y]) => findMarker({ kind: g.kind, x, y })))}
          target={goal && { x: goal.x, y: goal.y, colour: targetColour(goal) }}
          route={route?.points}
          labels={LABELS}
          sketch={SKETCH}
          zoom={me ? ZOOMS[zoom]! : ZOOMS.at(-1)!}
          look={look}
          onLook={setLook}
          inset={INSET}
        />
      </div>
      {wanted > 0 && <div className="pointer-events-none absolute inset-0 shadow-[inset_0_0_70px_24px_rgb(163_58_42/0.75)]" />}

      <div className="pointer-events-none absolute left-3 top-3">
        <Stars lit={wanted} className="mb-1.5 h-8 gap-1" />
        {now?.money !== undefined && <p className="outlined font-number text-xl leading-tight">{dollars(now.money)}</p>}
      </div>
      {now?.clock && <p className="outlined pointer-events-none absolute right-3 top-3 font-number text-xl leading-tight">{time(now.clock)}</p>}

      <div className="absolute right-2 top-12 flex flex-col gap-2">
        <Round label="Zoom in" off={zoom === 0} onClick={() => setZoom(step(zoom, -1))} path="M12 4v16M4 12h16" />
        <Round label="Zoom out" off={zoom === ZOOMS.length - 1} onClick={() => setZoom(step(zoom, 1))} path="M4 12h16" />
        {look && <Round label="Back to me" onClick={() => setLook(undefined)} path="M12 3l7 17-7-4-7 4z" lit />}
      </div>

      <div className="pointer-events-none absolute inset-x-3 bottom-3 flex items-end justify-between gap-3">
        {!road.live ? (
          <Note title={road.title} text={road.text} />
        ) : !me ? (
          <Note title="Inside" text="Step out and the map finds you." />
        ) : me.inside ? (
          <Note title="Inside" text="The map shows where you went in." />
        ) : goal ? (
          <p>
            <span className="outlined block font-number text-[58px] leading-none tracking-tight portrait:text-[44px]">
              {metres(route?.metres ?? distance(me, goal))}
            </span>
            <span className="outlined mt-1.5 block text-lg font-bold leading-none">
              {targetName(goal)}, {compass(bearing(me, goal))}
            </span>
          </p>
        ) : (
          <span />
        )}
        {now?.health !== undefined && (
          <div className="w-[136px] shrink-0 space-y-1.5">
            <Bar label="Health" value={now.health} max={now.maxHealth ?? Math.max(100, now.health)} className="bg-danger" />
            {!!now.armour && <Bar label="Armour" value={now.armour} max={now.maxArmour ?? Math.max(100, now.armour)} className="bg-water" />}
          </div>
        )}
      </div>
    </main>
  );
}

function Note({ title, text }: { title: string; text: string }) {
  return (
    <div className="border-[3px] border-ink bg-ground px-3 py-2">
      <p className="font-display text-2xl leading-tight">{title}</p>
      <p className="text-base leading-tight">{text}</p>
    </div>
  );
}

function Round({ label, path, onClick, off, lit }: { label: string; path: string; onClick: () => void; off?: boolean; lit?: boolean }) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={off}
      onClick={onClick}
      className={`flex h-12 w-12 items-center justify-center rounded-full border-[3px] border-ink disabled:opacity-50 ${lit ? "bg-accent" : "bg-ground"}`}
    >
      <svg
        viewBox="0 0 24 24"
        className={`h-6 w-6 stroke-ink ${lit ? "fill-ink" : "fill-none"}`}
        strokeWidth={3.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        <path d={path} />
      </svg>
    </button>
  );
}
