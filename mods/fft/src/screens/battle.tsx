import { useState, type ReactNode } from "react";
import { foes, matchLine, measure, WORD } from "../logic/advice.ts";
import { called, elements, statusWords, unitName, wears } from "../logic/label.ts";
import { lands, type Match } from "../logic/match.ts";
import { chosen, pickOf, type Pick } from "../logic/pick.ts";
import { coming, has } from "../logic/turns.ts";
import { useNames } from "../parts/art.tsx";
import { Bar } from "../parts/bar.tsx";
import { Face } from "../parts/face.tsx";
import type { Fight, Unit } from "../protocol.ts";

const MARK: Record<Match, string> = { best: "M2 8L7 3L12 8M2 13L7 8L12 13", good: "M2 10L7 5L12 10", even: "M2 7.5H12", bad: "M2 5L7 10L12 5" };

export function BattleScreen({ fight, rail }: { fight: Fight; rail: ReactNode }) {
  const names = useNames();
  const [pick, setPick] = useState<Pick>();
  const mine = measure(fight);
  const list = foes(fight);
  const unit = chosen(fight, pick);
  const choose = (u: Unit) => setPick(pickOf(fight, u));
  return (
    <main className="flex h-full flex-col">
      <TurnLine fight={fight} onTap={choose} />
      <div className="flex min-h-0 flex-1 portrait:flex-col">
        <div className="flex min-h-0 min-w-0 flex-1 portrait:flex-col-reverse portrait:gap-3 portrait:px-1.5">
          {list.length > 1 && (
            <nav
              aria-label="Enemies"
              className="scroll w-[182px] shrink-0 space-y-2.5 pb-3 pl-1.5 pr-3 pt-2.5 portrait:-mx-1.5 portrait:flex portrait:w-auto portrait:space-x-2.5 portrait:space-y-0 portrait:overflow-x-auto"
            >
              {list.map(({ unit: u, match }, i) => {
                const on = u === unit;
                return (
                  <button
                    key={`${u.slot}/${u.who}`}
                    type="button"
                    aria-current={on || undefined}
                    onClick={() => choose(u)}
                    className={`paper flex h-[60px] w-[164px] shrink-0 items-center gap-[7px] pl-[7px] pr-2 text-left ${on ? "paper-on" : i % 2 ? "paper-row-2" : "paper-row"}`}
                  >
                    <Face of={u} name={unitName(u, names)} size={48} />
                    <span className="min-w-0 flex-1">
                      <b className="block truncate font-extrabold leading-[20px]">{unitName(u, names)}</b>
                      <Bar label="Health" value={u.hp} max={u.maxHp} />
                      <span className="flex items-center gap-1 whitespace-nowrap text-[16px] font-bold leading-[21px]">
                        {match ? (
                          <>
                            <Mark match={match} />
                            {WORD[match]}
                          </>
                        ) : (
                          `HP ${u.hp}`
                        )}
                      </span>
                    </span>
                  </button>
                );
              })}
            </nav>
          )}
          {list.length < 2 && <span className="w-3 portrait:hidden" />}
          {unit ? (
            <Sheet key={`${unit.slot}/${unit.who}`} unit={unit} mine={mine} fight={fight} moved={pick !== undefined} />
          ) : (
            <p className="say title m-auto text-[28px]">No enemy is standing</p>
          )}
        </div>
        {rail}
      </div>
    </main>
  );
}

function Mark({ match }: { match: Match }) {
  return (
    <svg aria-hidden width="14" height="15" viewBox="0 0 14 15" className="shrink-0">
      <path d={MARK[match]} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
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

function Sheet({ unit, mine, fight, moved }: { unit: Unit; mine: Unit | undefined; fight: Fight; moved: boolean }) {
  const names = useNames();
  const name = unitName(unit, names);
  const job = called({ who: 0xff, job: unit.job }, names);
  const enemy = unit.side === "enemy";
  const match = enemy && mine ? foes(fight).find((f) => f.unit === unit)?.match : undefined;
  const by = enemy ? mine : undefined;
  const [front, side, back] = (["front", "side", "back"] as const).map((from) => lands(unit, from, by)) as [number, number, number];
  const long = name.length > 8;
  const facts = [
    [
      "Now",
      [unit.casting && `${names?.abilities?.[unit.casting.ability ?? -1] ?? "Spell"} lands in ${unit.casting.ticks}`, ...statusWords(unit.status)]
        .filter(Boolean)
        .join(", "),
    ],
    ["Weak to", elements(unit.weak)],
    ["Takes half from", elements(unit.halves)],
    ["Unhurt by", elements(unit.cancels)],
    ["Healed by", elements(unit.absorbs)],
    ["Wears", wears(unit, names)],
  ].filter((f): f is [string, string] => Boolean(f[1]));
  return (
    <section
      aria-label={name}
      className={`${moved ? "slides" : ""} paper my-1.5 mr-1.5 flex min-h-0 min-w-0 flex-1 flex-col px-3 pb-2 pt-2 portrait:mx-1.5 portrait:mt-2.5`}
    >
      <div className="-ml-1 flex shrink-0 gap-3">
        <Face of={unit} name={name} size={132} />
        <div className="flex min-w-0 flex-1 flex-col justify-center">
          <h1 className={`title ${long ? "text-[23px] leading-[23px]" : "text-[30px] leading-[28px]"}`}>{name}</h1>
          {job !== name && <p className="text-[16px] font-bold leading-[19px] text-muted">{job}</p>}
          <p className="mt-1 whitespace-nowrap font-bold leading-[25px]">
            Level <Big>{unit.level}</Big>
          </p>
          <p className="mb-1 whitespace-nowrap font-bold leading-[25px]">
            HP{" "}
            <Big>
              {unit.hp}/{unit.maxHp}
            </Big>
          </p>
          <Bar label="Health" value={unit.hp} max={unit.maxHp} height={9} blue={!enemy} />
        </div>
      </div>
      <p className="mt-2 shrink-0 leading-[20px]">
        {match && mine ? (
          <>
            <b className="font-extrabold">
              {WORD[match]} for {called(mine, names)}:
            </b>{" "}
            {matchLine(match)}
          </>
        ) : enemy ? (
          mine ? (
            "Its star sign is not known, so there is no match to tell"
          ) : (
            "None of yours is left to compare it with"
          )
        ) : (
          <>
            <b className="font-extrabold">MP {unit.mp}</b> of {unit.maxMp}, <b className="font-extrabold">speed {unit.speed}</b>, clock at{" "}
            {Math.min(100, unit.ct)} of 100
          </>
        )}
      </p>
      <Sides front={front} side={side} back={back} enemy={enemy} />
      <dl className="scroll fades -mt-1 min-h-0 flex-1 py-2 text-[17px] leading-[19px]">
        {facts.map(([what, text]) => (
          <div key={what}>
            <dt className="inline font-extrabold">{what}:</dt> <dd className="inline">{text}</dd>
          </div>
        ))}
        {!facts.length && <div>{has(unit, "ko") ? "Out of the fight" : "No weak element"}</div>}
      </dl>
    </section>
  );
}

const Big = ({ children }: { children: ReactNode }) => <span className="text-[24px] font-extrabold">{children}</span>;

/** The unit on its tile, with the chance that a plain attack from each side is not evaded. */
function Sides({ front, side, back, enemy }: { front: number; side: number; back: number; enemy: boolean }) {
  const best = back > side || side > front;
  return (
    <div role="group" aria-label={enemy ? "Chance to land a hit" : "Chance to be hit"} className="relative mx-auto h-[78px] w-[258px] shrink-0">
      <p className="absolute left-0 top-[30px] text-[16px] font-bold leading-[18px]">
        Front
        <Percent>{front}</Percent>
      </p>
      <span aria-hidden className="absolute left-[64px] top-[-12px] block h-[94px] w-[104px] bg-[url(./art/tile.webp)] bg-[length:100%_100%]" />
      <div className="absolute left-[170px] top-0 text-[16px] font-bold leading-[18px]">
        <p className="flex items-center gap-1.5">
          Back
          {best && <span className="ribbon">best</span>}
        </p>
        <Percent>{back}</Percent>
        <p className="mt-1 flex items-baseline gap-1.5">
          Side <Percent>{side}</Percent>
        </p>
      </div>
    </div>
  );
}
const Percent = ({ children }: { children: number }) => <span className="block text-[26px] font-extrabold leading-[25px]">{children}%</span>;
