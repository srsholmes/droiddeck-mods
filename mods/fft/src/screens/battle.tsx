import { useState, type ReactNode } from "react";
import { board, held, type Tapped } from "../logic/board.ts";
import { called, signName, statusWords, unitName, wears } from "../logic/label.ts";
import { coming, has } from "../logic/turns.ts";
import { useNames } from "../parts/art.tsx";
import { Bar } from "../parts/bar.tsx";
import { Face } from "../parts/face.tsx";
import type { Names } from "../archive/store.ts";
import type { Fight, Unit } from "../protocol.ts";

/** Both sides at a glance. A tapped unit takes the place of the other side until it is closed; nobody is picked for you. */
export function BattleScreen({ fight, rail }: { fight: Fight; rail: ReactNode }) {
  const [pick, setPick] = useState<Tapped>();
  const unit = held(fight, pick);
  const { yours, enemies } = board(fight);
  const tap = (u: Unit) => setPick(u === unit ? undefined : { slot: u.slot, who: u.who });
  const mine = unit?.side === "ally";
  return (
    <main className="flex h-full flex-col">
      <TurnLine fight={fight} onTap={tap} />
      <div className="flex min-h-0 flex-1 portrait:flex-col">
        <div className="flex min-h-0 min-w-0 flex-1 portrait:gap-0">
          {(!unit || mine) && <Side title="Yours" units={yours} fight={fight} on={unit} onTap={tap} />}
          {unit && !mine && <Side title="Enemies" units={enemies} fight={fight} on={unit} onTap={tap} />}
          {unit ? (
            <Sheet key={`${unit.slot}/${unit.who}`} unit={unit} acting={unit.slot === fight.acting} onClose={() => setPick(undefined)} />
          ) : (
            <Side title="Enemies" units={enemies} fight={fight} on={undefined} onTap={tap} />
          )}
        </div>
        {rail}
      </div>
    </main>
  );
}

/** What is going on with a unit: its spell on the way, then its conditions. */
const now = (u: Unit, names?: Names) => [
  ...(u.casting ? [`${names?.abilities?.[u.casting.ability ?? -1] ?? "Spell"} in ${u.casting.ticks}`] : []),
  ...statusWords(u.status),
];

function Side(props: { title: string; units: Unit[]; fight: Fight; on: Unit | undefined; onTap: (u: Unit) => void }) {
  const names = useNames();
  return (
    <nav aria-label={props.title} className="flex min-w-0 flex-1 flex-col portrait:basis-0">
      <h2 className="say title shrink-0 px-3 pt-2 text-[18px] leading-[20px]">{props.title}</h2>
      <div className="scroll fades min-h-0 flex-1 space-y-2 pb-3 pl-1.5 pr-2.5 pt-2">
        {props.units.map((u, i) => {
          const on = u === props.on;
          const name = unitName(u, names);
          const what = now(u, names).join(", ");
          return (
            <button
              key={`${u.slot}/${u.who}`}
              type="button"
              aria-current={on || undefined}
              onClick={() => props.onTap(u)}
              className={`paper flex h-[62px] w-full items-center gap-2 pl-[7px] pr-2 text-left ${on ? "paper-on" : i % 2 ? "paper-row-2" : "paper-row"}`}
            >
              <span className={has(u, "ko") ? "opacity-50 grayscale" : ""}>
                <Face of={u} name={name} size={48} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline gap-1.5 leading-[20px]">
                  <b className="min-w-0 flex-1 truncate font-extrabold">{name}</b>
                  {u.slot === props.fight.acting && <b className="text-[16px] font-extrabold text-[#7a2a22]">Now</b>}
                </span>
                <Bar label="Health" value={u.hp} max={u.maxHp} blue={u.side === "ally"} />
                <span className="flex gap-1.5 whitespace-nowrap text-[16px] font-bold leading-[21px]">
                  <span>{u.hp}</span>
                  {what && <span className="min-w-0 truncate text-muted">{what}</span>}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

/** What happens next, turns and spells, as many as fit on one line. */
function TurnLine({ fight, onTap }: { fight: Fight; onTap: (u: Unit) => void }) {
  const names = useNames();
  const at = (slot: number) => fight.units.find((u) => u.slot === slot)!;
  return (
    <ol
      aria-label="What happens next"
      data-clip
      className="strip relative z-10 flex h-14 shrink-0 flex-wrap justify-between gap-x-1.5 overflow-hidden px-[7px] pt-1"
    >
      {coming(fight.units, fight.acting, 10).map((next, i) => {
        const unit = at(next.slot);
        const now = next.kind === "turn" && next.slot === fight.acting && i === 0;
        return (
          <li key={i} className="h-[60px]">
            <button
              type="button"
              aria-label={`${unitName(unit, names)}, ${now ? "now" : `in ${next.ticks}`}`}
              onClick={() => onTap(unit)}
              className="flex h-12 items-center gap-1"
            >
              {next.kind === "turn" ? (
                <Face of={unit} name={unitName(unit, names)} size={48} side={unit.side} />
              ) : (
                <span className="spell">
                  <span className="max-w-[74px] truncate">{names?.abilities?.[unit.casting?.ability ?? -1] ?? "Spell"}</span>
                </span>
              )}
              {now ? <span className="flag">Now</span> : <span className="ticks">{next.ticks}</span>}
            </button>
          </li>
        );
      })}
    </ol>
  );
}

function Sheet({ unit, acting, onClose }: { unit: Unit; acting: boolean; onClose: () => void }) {
  const names = useNames();
  const name = unitName(unit, names);
  const job = called({ who: 0xff, job: unit.job }, names);
  const facts = [
    ["Now", now(unit, names).join(", ")],
    ["Wears", wears(unit, names)],
    ["Star sign", signName(unit.sign)],
  ].filter((f): f is [string, string] => Boolean(f[1]));
  const numbers = [
    ["MP", `${unit.mp}/${unit.maxMp}`],
    ["Speed", unit.speed],
    // The game takes the 100 off as the turn begins, but goes on showing it during the turn.
    ["CT", acting ? 100 : Math.min(100, unit.ct)],
  ] as const;
  return (
    <section
      aria-label={name}
      className="slides paper relative my-1.5 mr-1.5 flex min-h-0 min-w-0 flex-[1.25] flex-col px-3 pb-2 pt-2 portrait:mt-2.5 portrait:basis-0"
    >
      <button type="button" aria-label="Close" onClick={onClose} className="absolute right-0 top-0 z-10 grid h-11 w-11 place-items-center">
        <svg aria-hidden width="20" height="20" viewBox="0 0 20 20">
          <path d="M4 4L16 16M16 4L4 16" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
        </svg>
      </button>
      <div className="flex shrink-0 gap-3">
        <Face of={unit} name={name} size={104} />
        <div className="min-w-0 flex-1 pt-1">
          <h1 className="title mr-7 break-words text-[23px] leading-[23px]">{name}</h1>
          {job !== name && <p className="text-[16px] font-bold leading-[19px] text-muted">{job}</p>}
          <p className="mt-1 whitespace-nowrap font-bold leading-[25px]">
            Level <Big>{unit.level}</Big>
          </p>
        </div>
      </div>
      <p className="mb-1 mt-2 whitespace-nowrap font-bold leading-[25px]">
        HP{" "}
        <Big>
          {unit.hp}/{unit.maxHp}
        </Big>
      </p>
      <Bar label="Health" value={unit.hp} max={unit.maxHp} height={9} blue={unit.side === "ally"} />
      <dl className="mt-2 flex shrink-0 justify-between border-b border-[#6b4a2440] pb-1.5">
        {numbers.map(([what, value]) => (
          <div key={what}>
            <dt className="text-[16px] font-bold leading-[16px] text-muted">{what}</dt>
            <dd className="text-[20px] font-extrabold leading-[22px]">{value}</dd>
          </div>
        ))}
      </dl>
      <dl className="scroll fades min-h-0 flex-1 py-2 text-[17px] leading-[20px]">
        {facts.map(([what, text]) => (
          <div key={what}>
            <dt className="inline font-extrabold">{what}:</dt> <dd className="inline">{text}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

const Big = ({ children }: { children: ReactNode }) => <span className="text-[24px] font-extrabold">{children}</span>;
