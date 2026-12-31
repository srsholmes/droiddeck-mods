import type { ReactNode } from "react";
import { type Ahead, clock, countdown } from "../logic/chests.ts";
import { type Build, type Gear, type Item, nameOf, type Run, secret, seen } from "../logic/gear.ts";
import { type Recipe, recipes, todo } from "../logic/recipes.ts";
import { Chest, Icon } from "../parts/icon.tsx";
import { Strip } from "../parts/strip.tsx";

/** Where the next chest that can evolve comes from, in one line. */
function chestLine(ahead: Ahead | undefined): string {
  if (!ahead) return "Open a boss's chest that can evolve";
  const { next } = ahead;
  if (!next) return "No more chests planned that can do it";
  const sure = next.sure === undefined ? "" : `; ${next.maybe ? "" : "next "}for sure at ${clock(next.sure * 60)}`;
  // Also true once that chest is open, which the page can't see.
  if (next.now) return `${next.maybe ? "Maybe a chest" : "Chest"} for it from the ${clock(next.at * 60)} boss${sure}`;
  return `${next.maybe ? "Maybe a chest" : "Chest"} for it at ${clock(next.at * 60)}${next.inSeconds === undefined ? "" : `, in ${countdown(next.inSeconds)}`}${sure}`;
}

function Parts({ g, r, open, box }: { g: Gear; r: Recipe; open: boolean; box: number }) {
  const lit = r.state !== "blocked";
  return (
    <span className="flex shrink-0 items-center gap-1">
      {r.parts.map((p, i) => (
        <span key={p.id} className="flex items-center gap-1">
          {i > 0 && <b className="text-muted">+</b>}
          <Icon item={g.items.get(p.id)} box={box} secret={secret(g, p.id)} dim={p.level === undefined} glow={lit && p.level !== undefined} />
        </span>
      ))}
      <b className={lit ? "" : "text-muted"}>→</b>
      <Icon item={g.items.get(r.result)} box={box} secret={!open} dim={!lit} />
    </span>
  );
}

function Slots({ held, slots, items }: { held: [number, number][]; slots?: number; items: Map<number, Item> }) {
  const empty = Math.max(0, (slots ?? 0) - held.length);
  return (
    <span className="flex flex-wrap gap-1">
      {held.map(([id, level]) => {
        const last = level >= (items.get(id)?.levels ?? Infinity);
        return (
          <span key={id} className="relative">
            <Icon item={items.get(id)} box={36} />
            <b className={`shade absolute -bottom-0.5 right-0.5 text-[14px] leading-none ${last ? "text-accent" : "text-ink"}`}>{level}</b>
          </span>
        );
      })}
      {Array.from({ length: Math.min(empty, 12) }, (_, i) => (
        <span key={`empty${i}`} className="slot slot-empty" style={{ width: 36, height: 36 }} />
      ))}
    </span>
  );
}

export function BuildScreen({
  run,
  build,
  g,
  ahead,
  open,
  onOpen,
  note,
}: {
  run: Run;
  build: Build;
  g?: Gear;
  ahead?: Ahead;
  open: Set<number>;
  onOpen: (id: number) => void;
  note?: ReactNode;
}) {
  const list = g ? recipes(g) : [];
  // The top window is for something the player can still do; what cannot come any more stays in the list.
  const first = run.on && list[0]?.state !== "blocked" ? list[0] : undefined;
  const rows = first ? list.slice(1) : list;
  const known = (r: Recipe) => !!g && (seen(g, r.result) || open.has(r.result));
  const ready = first?.state === "ready";
  const others = list.filter((r) => r.state === "ready").length - 1;
  const name = first && g && (known(first) ? nameOf(g, first.result) : "An evolution");
  return (
    <>
      <Strip run={run} />
      <button
        type="button"
        disabled={!first}
        onClick={() => first && onOpen(first.result)}
        className={`window hero flex min-h-[84px] shrink-0 items-center gap-3 px-2 py-1 text-left ${ready && run.on ? "window-gold" : ""}`}
      >
        {!run.on ? (
          <span className="min-w-0">
            <b className="block text-[21px]">Last run</b>
            <span className="text-muted">{[run.name, run.time !== undefined && clock(run.time)].filter(Boolean).join(", ") || "Over"}</span>
          </span>
        ) : first && g ? (
          <>
            {ready ? <Chest box={62} open={ahead?.next?.now || (ahead?.next?.inSeconds ?? 99) < 15} /> : <Parts g={g} r={first} open={known(first)} box={34} />}
            <span className="min-w-0">
              <b className={`block text-[21px] leading-tight ${ready ? "text-accent" : ""}`}>
                {ready ? `${name} is ready` : known(first) ? name : "Closest evolution"}
              </b>
              <span className="block text-[16px] leading-tight">{ready ? chestLine(ahead) : todo(g, first)}</span>
              {ready && others > 0 && <span className="block text-[15px] leading-tight text-muted">and {others} more</span>}
            </span>
          </>
        ) : (
          <span>
            <b className="block text-[21px]">{!g ? "Reading the weapon list" : list.length ? "Nothing left to evolve" : "Nothing to evolve yet"}</b>
            <span className="text-[16px] text-muted">
              {!g ? "Evolutions show up in a moment" : list.length ? "See below for the reasons" : "No weapon here has a known evolution"}
            </span>
          </span>
        )}
      </button>
      {note}
      <ul className="window scroll min-h-[56px] flex-1 overflow-y-auto px-2">
        {rows.map((r) => (
          <li key={r.result} className="border-b border-white/10 last:border-0">
            <button
              type="button"
              onClick={() => onOpen(r.result)}
              className={`flex min-h-[50px] w-full items-center gap-3 py-1 text-left ${r.state === "blocked" ? "text-muted" : ""}`}
            >
              <Parts g={g!} r={r} open={known(r)} box={38} />
              <span className="min-w-0 text-[16px] leading-tight">
                {known(r) && <b className={`block text-[18px] ${r.state === "ready" ? "text-accent" : ""}`}>{nameOf(g!, r.result)}</b>}
                <span className={r.state === "ready" ? "text-accent" : ""}>{todo(g!, r)}</span>
              </span>
            </button>
          </li>
        ))}
        {!rows.length && <li className="py-3 text-[16px] text-muted">{g ? "No other evolution started." : "Waiting for the game's own list."}</li>}
      </ul>
      <section className="shelf flex shrink-0 flex-wrap justify-between gap-x-3 gap-y-1">
        <Slots held={build.weapons} slots={build.weaponSlots} items={g?.items ?? new Map()} />
        <Slots held={build.passives} slots={build.passiveSlots} items={g?.items ?? new Map()} />
      </section>
    </>
  );
}
