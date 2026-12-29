import { distance, dollars, metres, target, type Blip, type Group, type Player, type Road, type Status } from "@mods/gta-de";
import { MapView, Stars, useAssets, useRoute } from "@mods/gta-de/react";
import { useMemo, useState } from "react";
import { picture, SPRAY } from "../data/blips.ts";
import { ammo } from "../data/weapons.ts";
import { districtAt, namesThatFit, readDistricts } from "../logic/districts.ts";
import { warning } from "../logic/warning.ts";
import { SKETCH, STYLE } from "../parts/look.ts";
import { Vital } from "../parts/drawings.tsx";

/** CSS pixels to a metre: the street, the district, the island, the whole city. */
const ZOOMS = [0.9, 0.42, 0.2, 0.095];
const INSET = { top: 96, right: 70, bottom: 118, left: 30 };
/** Kind of blip the game hides during a mission: whoever has the next one. */
const CONTACT = 5;
const PINK = "#f65cb2";
const GOAL = { waypoint: "to your mark", spray: "to the spray shop", mission: "to the next place" } as const;

interface Props {
  me: Player;
  status?: Status;
  blips: Blip[];
  finds: Group["items"];
  road: Road;
  /** The player wants to be told what to do in danger. */
  hints: boolean;
}
/** The whole city with you in it, and how far it is. */
export function MapScreen({ me, status, blips, finds, road, hints }: Props) {
  const [zoom, setZoom] = useState(1);
  const [look, setLook] = useState<{ x: number; y: number }>();
  const list = useAssets().text("navig.zon");
  const districts = useMemo(() => readDistricts(list), [list]);
  const shown = status?.mission ? blips.filter((b) => b.kind !== CONTACT) : blips;
  const goal = target(shown, me, status?.wanted, SPRAY, hints);
  const route = useRoute(me, goal);
  const near = !!goal && distance(me, goal) < 20;
  const away = goal ? (route?.metres ?? distance(me, goal)) : 0;
  const place = me.inside ? "Inside" : districtAt(districts, look ?? me);
  const alarm = road.live ? warning(me, status, hints) : undefined;
  const now = road.live ? status : undefined; // old numbers must not look live
  const gun = now?.weapons?.find((w) => w.slot === now.slot);
  const left = gun && ammo(gun);
  return (
    <main className="absolute inset-0 overflow-hidden text-white" data-clip>
      <div className={`absolute inset-0 ${road.live ? "" : "opacity-70 saturate-[0.35]"}`}>
        <MapView
          style={STYLE}
          world={2600}
          me={me}
          blips={shown.filter((b) => !b.waypoint || b !== goal?.blip).map((b) => ({ x: b.x, y: b.y, icon: picture(b.icon), colour: PINK }))}
          finds={finds.map(([x, y]) => ({ x, y, colour: "#ffd257", small: true }))}
          target={goal && { x: goal.x, y: goal.y, colour: goal.why === "spray" ? "#7cc8ff" : PINK }}
          route={route?.points}
          labels={namesThatFit(
            districts.filter((d) => d.name !== place),
            ZOOMS[zoom]!,
          )}
          sketch={SKETCH}
          zoom={ZOOMS[zoom]!}
          look={look}
          onLook={setLook}
          inset={INSET}
        />
      </div>

      <div className="pointer-events-none absolute left-3 top-2">
        {now?.money !== undefined && <p className="edged text-[34px] leading-none text-[#96f29c] portrait:text-[27px]">{dollars(now.money)}</p>}
        <div className="mt-2 flex gap-4 text-[25px] leading-none">
          {now?.health !== undefined && <Vital kind="health" value={now.health} low={now.health < 25} />}
          {!!now?.armour && <Vital kind="armour" value={now.armour} />}
        </div>
      </div>
      <div className="pointer-events-none absolute right-3 top-2 flex flex-col items-end gap-2">
        <Stars lit={now?.wanted ?? 0} className="h-8 gap-0.5 portrait:h-6" />
        {left && (
          <p className="edged text-[25px] leading-none">
            {left.clip ?? left.rest} {left.clip !== undefined && <span className="text-[19px]">/ {left.rest}</span>}
          </p>
        )}
      </div>

      <div className="absolute right-2 top-[92px] flex flex-col gap-2">
        <Round label="Zoom in" off={!zoom} onClick={() => setZoom(zoom - 1)} path="M12 4v16M4 12h16" />
        <Round label="Zoom out" off={zoom === ZOOMS.length - 1} onClick={() => setZoom(zoom + 1)} path="M4 12h16" />
      </div>

      <div className="pointer-events-none absolute inset-x-3 bottom-2 flex items-end justify-between gap-2">
        <div className="min-w-0">
          {goal && road.live && (
            <p className="leading-none">
              <span className="edged text-[50px] leading-none">{near ? "You are there" : metres(Math.max(20, away))}</span>
              {!near && <span className="edged ml-2 whitespace-nowrap text-[19px] portrait:ml-0 portrait:block portrait:pt-1">{GOAL[goal.why]}</span>}
            </p>
          )}
          {place && <p className="script mt-1 whitespace-nowrap text-[46px] leading-[1.15]">{place}</p>}
        </div>
        {look && (
          <button
            type="button"
            onClick={() => setLook(undefined)}
            className="pointer-events-auto min-h-[48px] shrink-0 rounded-xl border-[3px] border-ink bg-ground px-3 text-[19px] font-bold text-ink"
          >
            Back to me
          </button>
        )}
      </div>
      {(alarm || !road.live) && (
        <p
          className={`absolute inset-x-14 top-[104px] rounded-xl border-[3px] border-ink px-3 py-2 text-center text-[22px] font-bold leading-tight ${alarm ? "bg-danger" : "bg-ground text-ink"}`}
          role="status"
        >
          {alarm ?? road.title}
        </p>
      )}
    </main>
  );
}

function Round({ label, path, onClick, off }: { label: string; path: string; onClick: () => void; off?: boolean }) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={off}
      onClick={onClick}
      className="flex h-12 w-12 items-center justify-center rounded-full border-[3px] border-ink bg-ground disabled:opacity-50"
    >
      <svg viewBox="0 0 24 24" className="h-6 w-6 stroke-ink" strokeWidth={4} strokeLinecap="round" aria-hidden>
        <path d={path} />
      </svg>
    </button>
  );
}
