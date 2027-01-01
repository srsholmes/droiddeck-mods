import { useState } from "react";
import { fraction } from "@mods/ui";
import { enemyNames, focusOf, fromBehind, leanings, list, lootOf, tipFor, type Battle, type Party, type Tip } from "../logic/advice.ts";
import type { Names } from "../logic/archive.ts";
import type { Painting } from "../logic/painting.ts";
import type { Tables } from "../logic/tables.ts";
import { Backdrop } from "../parts/canvas.tsx";
import { HintsOff } from "../parts/hints.tsx";
import { RAIL_WIDTH } from "../parts/rail.tsx";
import { useSettings } from "../settings.ts";

interface Props {
  battle?: Battle;
  party: Party["members"];
  tables?: Tables;
  names?: Names;
  faces?: (string | undefined)[];
  painting?: Painting;
}

const nameOf = (m: Party["members"][number] | undefined) => m?.name ?? "Someone";

export function FightScreen({ battle, party, tables, names, faces, painting }: Props) {
  const { hints } = useSettings();
  const [tapped, setTapped] = useState<number>();
  const focus = battle && focusOf(battle, tapped);
  const type = focus && battle.types.find((t) => t.type === focus.type);
  const called = battle ? enemyNames(battle) : new Map<number, string>();
  const tip = type && battle ? tipFor(type, party, battle.party, tables) : undefined;
  const caster = tip?.kind === "spell" ? party.find((m) => m.slot === tip.member) : undefined;
  const alive = (type: number) => battle!.enemies.filter((e) => e.type === type && e.hp > 0);
  /** The others of its kind, by their letter. */
  const siblings = focus ? alive(focus.type).filter((e) => e.slot !== focus.slot) : [];
  const title = (focus && called.get(focus.slot)) ?? "";
  // one button for each other kind; its siblings show once it is in front
  const others = (battle?.types ?? [])
    .filter((t) => t.type !== focus?.type)
    .map((t) => ({ kind: t, alive: alive(t.type) }))
    .filter((o) => o.alive.length > 0);
  const live = battle?.party ?? [];

  return (
    <main className="absolute inset-0">
      <div data-clip className="absolute inset-0 overflow-hidden">
        <Backdrop painting={painting} className="scale-105 blur-[1px] brightness-110 saturate-[1.2]" />
        <div className="absolute inset-0 bg-[radial-gradient(420px_360px_at_78%_40%,#4a7fb055,#0000_70%),linear-gradient(90deg,#000b,#0005_55%,#0000)]" />
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/20 via-40% to-transparent" />
      </div>
      {!focus || !type || !tip ? (
        <div className="absolute inset-y-0 left-0 flex items-center justify-center p-4" style={{ right: RAIL_WIDTH }}>
          <div className="window px-5 py-3 text-center">
            <b className="block text-2xl">No fight now</b>
            <span className="text-lg text-muted">{hints ? "What to use shows here when one starts" : "Your party shows here when one starts"}</span>
          </div>
        </div>
      ) : !hints ? (
        <Plain battle={battle!} party={party} faces={faces} />
      ) : (
        <div className="absolute inset-y-0 left-4 flex flex-col justify-between py-2" style={{ right: RAIL_WIDTH + 4 }}>
          <header>
            <div className="flex items-start justify-between gap-2">
              <h1 className={`font-bold ${title.length * 17 + siblings.length * 44 > 400 ? "text-2xl leading-[34px]" : "text-[34px] leading-none"}`}>
                {title}
              </h1>
              <div className="-my-[5px] flex shrink-0">
                {siblings.map((e) => (
                  <button
                    key={e.slot}
                    type="button"
                    aria-label={called.get(e.slot)}
                    onClick={() => setTapped(e.slot)}
                    className="h-11 w-11 text-2xl font-semibold text-muted underline decoration-white/40 underline-offset-4"
                  >
                    {called.get(e.slot)!.slice(-1)}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-start justify-between gap-3">
              <div className="w-[250px] min-w-0">
                <p className="mt-0.5 leading-none">
                  <b className="text-[40px]">{focus.hp.toLocaleString("en")}</b>
                  <span className="text-xl text-muted"> / {focus.maxHp.toLocaleString("en")}</span>
                </p>
                <div className="gauge mt-1 h-3">
                  <i style={{ width: `${fraction(focus.hp, focus.maxHp) * 100}%`, background: "linear-gradient(#ffc7b0,#ff5b3a 45%,#b81f10)" }} />
                </div>
              </div>
              <div className="-mb-6 flex flex-col items-end">
                {others.map((o) => (
                  <button
                    key={o.kind.type}
                    type="button"
                    onClick={() => setTapped(o.alive[0]!.slot)}
                    className="min-h-[44px] whitespace-nowrap text-right text-lg leading-tight text-muted underline decoration-white/40 underline-offset-4"
                  >
                    {o.alive.length > 1 ? `${o.kind.name ?? "Enemy"} x${o.alive.length}` : called.get(o.alive[0]!.slot)}
                  </button>
                ))}
              </div>
            </div>
          </header>
          <TipWindow tip={tip} type={type} caster={caster && { name: nameOf(caster), face: faces?.[caster.id] }} names={names} />
          <Facts type={type} names={names} />
          <footer className="flex items-end gap-4">
            {party.map((m) => (
              <Member key={m.slot} member={m} now={live.find((l) => l.slot === m.slot)} />
            ))}
          </footer>
        </div>
      )}
    </main>
  );
}

/** Without hints: who stands there, by the names the game shows, and your party large. */
function Plain({ battle, party, faces }: { battle: Battle; party: Props["party"]; faces: Props["faces"] }) {
  const kinds = battle.types
    .map((t) => ({ ...t, alive: battle.enemies.filter((e) => e.type === t.type && e.hp > 0).length }))
    .filter((t) => t.alive > 0)
    .map((t) => `${t.name ?? "Enemy"}${t.alive > 1 ? ` x${t.alive}` : ""}`);
  return (
    <div className="absolute inset-y-0 left-4 flex flex-col justify-between pb-1 pt-2.5" style={{ right: RAIL_WIDTH + 4 }}>
      <h1 className={`font-bold leading-tight ${kinds.length > 1 ? "text-2xl" : "text-[34px]"}`}>{kinds.join(", ")}</h1>
      <div className="flex flex-col gap-2">
        {party.map((m) => (
          <div key={m.slot} className="window flex items-center gap-3 overflow-hidden px-3 py-1" data-clip>
            {faces?.[m.id] && <img src={faces[m.id]} alt="" className="-my-1 h-[76px]" />}
            <Member member={m} now={battle.party.find((l) => l.slot === m.slot)} large />
          </div>
        ))}
        {!party.length && <p className="text-lg text-muted">Your party has not arrived yet</p>}
      </div>
      <HintsOff className="self-start" />
    </div>
  );
}

function TipWindow({ tip, type, caster, names }: { tip: Tip; type: Battle["types"][number]; caster?: { name: string; face?: string }; names?: Names }) {
  const lean = leanings(type);
  const [title, line] =
    tip.kind === "spell"
      ? [names?.attacks[tip.attack] || `${tip.element} magic`, `${caster?.name ?? "Someone"} has it${tip.summon ? ", if not used up" : ""}`]
      : tip.kind === "nobody"
        ? [list(tip.elements), "It is weak to this, but nobody can cast it now"]
        : tip.kind === "unknown"
          ? [list(tip.elements), "It is weak to this"]
          : ["No weak point", "Use your strongest attack"];
  const warn = [
    lean.heals.length && `${list(lean.heals)} ${lean.heals.length > 1 ? "heal" : "heals"} it`,
    lean.hurtByHealing && "Healing hurts it",
    lean.none.length && `${list(lean.none)} ${lean.none.length > 1 ? "do" : "does"} nothing`,
    lean.half.length && `${list(lean.half)} only ${lean.half.length > 1 ? "do" : "does"} half`,
  ].filter(Boolean) as string[];
  return (
    <section data-clip className="window relative w-[330px] max-w-full shrink-0 overflow-hidden px-4 py-1.5">
      <div className={caster?.face ? "pr-[104px]" : ""}>
        <p className="text-base font-semibold leading-tight text-accent">{tip.kind === "no weakness" ? "Tip" : "Tip: use"}</p>
        <h2 className="text-[32px] font-bold leading-none">{title}</h2>
        <p className="mt-0.5 text-lg font-semibold leading-tight">{line}</p>
        {tip.kind === "spell" && <p className="mt-1 text-base leading-tight text-muted">Weak to {list(lean.weak)}</p>}
        {warn.slice(0, tip.kind === "spell" ? 1 : 2).map((w) => (
          <p key={w} className="text-base leading-tight text-muted">
            {w}
          </p>
        ))}
      </div>
      {caster?.face && (
        <img
          src={caster.face}
          alt=""
          className="absolute bottom-0 right-1 w-[108px] [mask-image:linear-gradient(90deg,#0000_2%,#000_26%)] [-webkit-mask-image:linear-gradient(90deg,#0000_2%,#000_26%)]"
        />
      )}
    </section>
  );
}

function Facts({ type, names }: { type: Battle["types"][number]; names?: Names }) {
  const behind = fromBehind(type);
  const loot = lootOf(type, names);
  const rows = [
    loot.steal.length ? (
      <>
        Steal <b className="text-white">{list(loot.steal)}</b>
      </>
    ) : type.loot.some(([c]) => c >= 128) ? (
      "Has something to steal"
    ) : (
      "Nothing to steal"
    ),
    loot.always.length > 0 && (
      <>
        Always drops <b className="text-white">{list(loot.always)}</b>
      </>
    ),
    loot.drop.length > 0 && !loot.always.length && (
      <>
        May drop <b className="text-white">{list(loot.drop)}</b>
      </>
    ),
    loot.morph && (
      <>
        Morph into <b className="text-white">{loot.morph}</b>
      </>
    ),
  ].filter(Boolean);
  return (
    <section className="text-[17px] leading-tight text-muted">
      {behind && (
        <p className="text-xl font-bold leading-tight text-white">
          From behind: <span className="text-accent">{behind}x damage</span>
        </p>
      )}
      {rows.slice(0, behind ? 2 : 3).map((row, i) => (
        <p key={i}>{row}</p>
      ))}
    </section>
  );
}

/** The game's own HP line is blue; an enemy's is red. */
const HP_BAR = "linear-gradient(#cfe6ff,#5fa8f5 50%,#2f6cc0)";

function Member({ member, now, large = false }: { member: Party["members"][number]; now?: Battle["party"][number]; large?: boolean }) {
  const hp = now?.hp ?? member.hp;
  const max = now?.maxHp ?? member.maxHp;
  const time = hp > 0 ? (now?.atb ?? 0) : 0;
  return (
    <div className={`min-w-0 flex-1 ${large ? "" : "max-w-[150px]"}`}>
      <p className="flex flex-wrap items-baseline justify-between gap-x-1 leading-tight">
        <b className={`max-w-full truncate ${large ? "text-xl leading-tight" : "text-lg"}`}>{nameOf(member)}</b>
        <span className={`shrink-0 text-muted ${large ? "text-lg leading-tight" : "text-[15px]"}`}>MP {now?.mp ?? member.mp}</span>
      </p>
      <p
        className={`flex flex-wrap items-baseline justify-between leading-tight ${large ? "text-2xl" : "text-lg"} ${hp === 0 ? "text-danger" : hp <= max / 4 ? "text-accent" : ""}`}
      >
        <span>
          {hp}
          <span className="text-[15px] text-muted">/{max}</span>
        </span>
        {now?.limit && hp > 0 && <b className="text-base leading-none text-[#ff9fd8]"> Limit</b>}
      </p>
      <div className="gauge mt-0.5" role="meter" aria-label="HP" aria-valuenow={hp} aria-valuemax={max}>
        <i style={{ width: `${fraction(hp, max) * 100}%`, background: hp <= max / 4 ? "linear-gradient(#fff6b0,#ffd23c 50%,#d08a12)" : HP_BAR }} />
      </div>
      {/* the turn: a thin line without the frame of the HP bar, and a word once it is full */}
      <div className="mt-0.5 flex h-4 items-center gap-2 text-[15px] leading-none text-muted">
        {time >= 255 ? (
          <b className="text-white">Ready</b>
        ) : (
          <>
            Time
            <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/20" role="meter" aria-label="Time" aria-valuenow={time} aria-valuemax={255}>
              <i className="block h-full bg-[#cfd6e4] transition-[width] duration-500 ease-linear" style={{ width: `${fraction(time, 255) * 100}%` }} />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
