import { useRef, useState, type ReactNode } from "react";
import { Pic } from "../art/pictures.tsx";
import { useSize } from "@mods/ui";
import { brief } from "../logic/names.ts";
import { inNeed, lineOf } from "../logic/needs.ts";
import { shelves, short } from "../logic/stores.ts";
import { DayDial } from "../parts/day-dial.tsx";
import { BedSign, FaithSign, FlockSign, FoodSign, HealthSign, WarmthSign } from "../parts/icons.tsx";
import { Cloth, Face, Groove, Off } from "../parts/pieces.tsx";
import type { Follower, Thing, Topic } from "../protocol.ts";

/** Width of one in the row of those in need, CSS px. */
const FACE = 104;
const PHASE = { dawn: "Dawn", morning: "Morning", afternoon: "Afternoon", dusk: "Dusk", night: "Night" } as const;

interface Props {
  cult: Topic<"cult">;
  flock: Topic<"flock"> | undefined;
  stores: Topic<"stores"> | undefined;
  off: string[];
  /** To one follower, or to all of them. */
  onFollower: (id?: number) => void;
}

/** The cult at a glance: the day, its bars, who needs you, and what is in the stores. */
export function CultScreen({ cult, flock, stores, off, onFollower }: Props) {
  return (
    <div className="flex h-full flex-col gap-1.5 px-3 pt-2">
      <Head cult={cult} />
      {flock && <Needs list={flock.list} beds={cult.beds} onFollower={onFollower} />}
      <Off parts={off} />
      {stores && <Stores list={stores.list} />}
    </div>
  );
}

function Head({ cult }: { cult: Topic<"cult"> }) {
  return (
    <header className="shade-text flex shrink-0 items-center gap-x-2.5 gap-y-1.5 max-[480px]:flex-wrap">
      <DayDial time={cult.time} phase={cult.phase} size={62} />
      <div className="min-w-0 flex-1">
        <h1 className="truncate font-display text-[27px] leading-none">{brief(cult.name ?? "Your cult", cult.warmth === undefined ? 20 : 15)}</h1>
        <p className="mt-0.5 truncate text-[18px] text-muted">
          Day {cult.day}, {cult.season === "winter" ? "winter" : PHASE[cult.phase]}
        </p>
      </div>
      <div
        className={`grid shrink-0 gap-x-3 gap-y-1 max-[480px]:w-full max-[480px]:auto-cols-fr max-[480px]:grid-flow-col ${cult.warmth === undefined ? "" : "min-[481px]:grid-cols-2"}`}
      >
        <Bar name="Faith" value={cult.faith} color="#ffd9a0" sign={<FaithSign size={20} />} />
        <Bar name="Food" value={cult.food} color="#f0913f" sign={<FoodSign size={20} />} />
        <Bar name="Health" value={cult.health} color="#9fd070" sign={<HealthSign size={20} />} />
        <Bar name="Warmth" value={cult.warmth} color="#ff8a35" sign={<WarmthSign size={20} />} />
      </div>
    </header>
  );
}

function Bar({ name, value, color, sign }: { name: string; value: number | undefined; color: string; sign: ReactNode }) {
  if (value === undefined) return null;
  return (
    <span className="flex h-5 items-center gap-1.5">
      {sign}
      <Groove name={name} value={value} color={color} className="w-[118px] max-[480px]:w-auto max-[480px]:flex-1" />
    </span>
  );
}

function Needs({ list, beds, onFollower }: { list: Follower[]; beds: number | undefined; onFollower: Props["onFollower"] }) {
  const need = inNeed(list);
  const box = useRef<HTMLUListElement>(null);
  const fit = Math.max(1, Math.floor((useSize(box)?.width ?? 0) / FACE));
  // The last place says how many more there are.
  const shown = need.length > fit ? need.slice(0, fit - 1) : need;
  return (
    <section className="shrink-0">
      <h2 className="shade-text flex items-center gap-4 text-[18px]">
        <span className="flex-1 font-display text-[22px]">
          {list.length === 0 ? "No followers yet" : need.length ? `${need.length} ${need.length === 1 ? "needs" : "need"} you` : "All is well"}
        </span>
        <span className="flex items-center gap-1.5">
          <FlockSign size={22} />
          {list.length} {list.length === 1 ? "follower" : "followers"}
        </span>
        {beds !== undefined && (
          <span className={`flex items-center gap-1.5 ${beds < list.length ? "text-danger" : ""}`}>
            <BedSign size={22} />
            {beds} {beds === 1 ? "bed" : "beds"}
          </span>
        )}
      </h2>
      {need.length > 0 && (
        <ul ref={box} className="-mx-1.5 mt-0.5 flex">
          {shown.map((f) => (
            <li key={f.id} className="shrink-0">
              <button type="button" aria-label={f.name} onClick={() => onFollower(f.id)} className="flex w-[104px] flex-col items-center">
                <Face of={f} size={74} bad />
                <span className="shade-text -mt-1 w-full truncate text-center text-[18px]">{brief(f.name, 12)}</span>
                <Cloth className="text-[16px]">{lineOf(f).text}</Cloth>
              </button>
            </li>
          ))}
          {shown.length < need.length && (
            <li className="shrink-0">
              <button type="button" onClick={() => onFollower(undefined)} className="grid h-[74px] w-[104px] place-items-center">
                <span className="cloth px-2 py-1 font-display text-[22px]">{need.length - shown.length} more</span>
              </button>
            </li>
          )}
        </ul>
      )}
    </section>
  );
}

function Stores({ list }: { list: Thing[] }) {
  const [picked, pick] = useState<string>();
  const named = list.find((t) => t.id === picked);
  return (
    <section className="plate flex min-h-0 flex-1 flex-col px-3 pt-2">
      <h2 className="flex shrink-0 items-baseline gap-3">
        <span className="font-display text-[22px]">Stores</span>
        <span className="min-w-0 flex-1 truncate text-right text-[18px] text-accent">{named ? `${named.name}: ${named.count}` : ""}</span>
      </h2>
      {list.length === 0 ? (
        <p className="py-3 text-muted">The stores are empty.</p>
      ) : (
        <div className="fade-list -mx-1 min-h-0 flex-1 pb-5 pt-1">
          <ul className="flex flex-wrap gap-x-1">
            {shelves(list).flatMap(({ things }) =>
              things.map((t) => (
                <li key={t.id}>
                  <button
                    type="button"
                    aria-label={`${t.name}: ${t.count}`}
                    aria-pressed={t.id === picked}
                    onClick={() => pick(t.id === picked ? undefined : t.id)}
                    className={`flex h-[46px] min-w-[80px] items-center gap-1.5 rounded-lg px-1.5 ${t.id === picked ? "bg-accent/25" : ""}`}
                  >
                    <Pic name={t.pic} className="h-9 w-9" instead={<span className="max-w-[92px] truncate text-[16px] text-muted">{t.name}</span>} />
                    <b className="text-[20px] font-extrabold">{short(t.count)}</b>
                  </button>
                </li>
              )),
            )}
          </ul>
        </div>
      )}
    </section>
  );
}
