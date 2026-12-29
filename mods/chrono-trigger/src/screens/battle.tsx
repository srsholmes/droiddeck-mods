import { useEffect, useState } from "react";
import type { Tech } from "../art/tables.ts";
import { HEROES } from "../data/heroes.ts";
import { PARTS, TIPS } from "../data/tips.ts";
import { advise, canCharm, headline, label, read, target, warnings, type Battle, type Seen } from "../logic/advice.ts";
import type { Known } from "../logic/techs.ts";
import { ElementIcon, Face, Pixels, usePicture, useTables, Window } from "../parts/art.tsx";
import { Dial } from "../parts/dial.tsx";
import { Heroes } from "../parts/heroes.tsx";
import { HintsOff } from "../parts/hints.tsx";
import { useSettings } from "../parts/settings.ts";

/** The monster on the clock face, what hurts it, and who can do that now. */
export function BattleScreen({ battle, met, known, names }: { battle: Battle; met: Seen["met"]; known: Known; names: ReadonlyMap<number, string> }) {
  const tables = useTables();
  const { hints, health } = useSettings();
  const [tapped, tap] = useState<number>();
  const { foes, friends } = battle;
  const foe = target(foes, tapped, hints);
  if (!foe) return <Quiet title={met.length ? "They are beaten" : "A fight begins"} friends={friends} names={names} />;

  const several = foes.length > 1;
  const upright = window.innerHeight > window.innerWidth;
  const { name, letter } = label(foe, met, tables?.monsters);
  const part = PARTS[foe.id];
  const reading = read(foe);
  const head = headline(reading);
  const tip = hints ? TIPS[foe.id] : undefined;
  const charm = hints && canCharm(friends, known) ? tables?.charms.get(foe.id) : undefined;
  const notes = hints ? [...warnings(reading), ...(charm ? [`Charm: ${charm}`] : [])] : [];
  return (
    <main className="stage absolute inset-0 flex flex-col overflow-hidden">
      <Dial className={several ? "-top-6 right-[-50px] h-[330px] w-[310px]" : "-top-7 left-[-18px] h-[330px] w-[310px]"} />
      {!several && <Pendulum />}
      <div className="relative min-h-0 flex-1">
        {several ? (
          <>
            <div key={foe.slot} className="rise absolute bottom-1 right-[10px] flex w-[190px] items-end justify-center portrait:w-[170px]">
              <Pixels name={`monster:${foe.id}`} max={upright ? [160, 130] : [180, tip || !hints ? 92 : 128]} className="monster" />
            </div>
            <div className="relative flex h-full flex-col gap-1.5 p-3 pb-1">
              <div className="flex items-start gap-2">
                <div className="flex max-w-[68%] flex-wrap gap-1.5">
                  {foes.map((f) => (
                    <button
                      key={f.slot}
                      type="button"
                      aria-label={`Show ${label(f, met, tables?.monsters).name}`}
                      onClick={() => tap(f.slot)}
                      className={`foe ${f.slot === foe.slot ? "foe-open" : ""} ${foes.length > 4 ? "foe-small" : ""}`}
                    >
                      <Pixels name={`monster:${f.id}`} max={foes.length > 4 ? [40, 38] : [62, 60]} className="monster" />
                      <b>{label(f, met, tables?.monsters).letter ?? (PARTS[f.id] ? PARTS[f.id]![0]!.toUpperCase() : "")}</b>
                    </button>
                  ))}
                </div>
                <h1 className="title min-w-0 flex-1 text-[25px] leading-[27px]">
                  {name}
                  {letter && ` ${letter}`}
                  {part && <span className="block text-[21px] leading-[23px]">{part}</span>}
                </h1>
              </div>
              {hints && <Reads key={foe.slot} head={head} mark={foe.elements.join()} row />}
              {notes.map((n) => (
                <p key={n} className="max-w-[56%] text-[18px] leading-[21px]">
                  {n}
                </p>
              ))}
              <Health foe={foe} always={hints && health} />
            </div>
          </>
        ) : (
          <>
            <div className="ground absolute bottom-0 left-[8px] h-[44px] w-[55%]" />
            <div key={foe.id} className="rise absolute bottom-3 left-[8px] flex h-full w-[55%] items-end justify-center">
              <Pixels name={`monster:${foe.id}`} max={upright ? [200, 200] : [236, tip || !hints ? 156 : 196]} className="monster" />
            </div>
            <div className="flex h-full flex-col p-3 pb-1">
              <h1 className="title relative text-[30px] leading-[32px]">
                {name}
                {part && `, ${part}`}
              </h1>
              <Health foe={foe} always={hints && health} />
              <div className="relative mb-auto ml-auto mt-auto w-[45%] pl-2">
                {hints && <Reads key={foe.slot} head={head} mark={foe.elements.join()} />}
                {notes.map((n) => (
                  <p key={n} className="mt-1 text-[18px] leading-[21px]">
                    {n}
                  </p>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
      <footer className="relative flex flex-col gap-2 p-3 pt-1">
        {tip && (
          <Window className="flex items-center gap-3 px-2 py-0.5">
            <b className="title text-[20px] text-muted">Tip</b>
            <p className="text-[18px] leading-[21px]">{tip}</p>
          </Window>
        )}
        {hints ? (
          <>
            <Do battle={battle} foe={foe} known={known} names={names} techs={tables?.techs} short={several || tip !== undefined} />
            <Friends friends={friends} names={names} />
          </>
        ) : (
          <>
            <HintsOff className="-mb-2" />
            <Heroes heroes={friends} names={names} />
          </>
        )}
      </footer>
    </main>
  );
}

function Reads({ head, mark, row = false }: { head: ReturnType<typeof headline>; mark: string; row?: boolean }) {
  /* a changed barrier flashes once; the first look at an enemy does not */
  const [now, set] = useState({ mark, flash: false });
  if (now.mark !== mark) set({ mark, flash: true });
  const long = head.big.length > 9;
  return (
    <div key={mark} className={`flex items-center gap-2 ${now.flash ? "flash" : ""}`}>
      {head.element !== undefined && <ElementIcon element={head.element} size={row ? 28 : 34} />}
      <p className={row ? "flex items-baseline gap-2" : ""}>
        <span className={row ? "text-[22px] leading-[30px]" : "block text-[22px] leading-[22px]"}>{head.small}</span>
        <span className={row ? "text-[30px] leading-[32px]" : `block ${long ? "text-[27px] leading-[28px]" : "text-[42px] leading-[38px]"}`}>{head.big}</span>
      </p>
    </div>
  );
}

/** Only when the game shows it too, or when asked for in the settings. */
function Health({ foe, always }: { foe: Battle["foes"][number]; always: boolean }) {
  if (!foe.shown && !always) return null;
  return (
    <p className="relative text-[18px] leading-[21px]">
      <span className="soft">HP</span> {foe.hp}/{foe.maxHp}
    </p>
  );
}

const cost = (tech: Tech) => tech.by.map((b) => b.mp).join(" + ");

function Do({
  battle: { foes, friends },
  foe,
  known,
  names,
  techs,
  short,
}: {
  battle: Battle;
  foe: Battle["foes"][number];
  known: Known;
  names: ReadonlyMap<number, string>;
  techs: readonly Tech[] | undefined;
  short: boolean;
}) {
  if (!techs) return null;
  const { alone, together, nobody } = advise(techs, foe, foes, friends, known);
  const who = (t: Tech) => t.by.map((b) => names.get(b.hero) ?? HEROES[b.hero]!.name).join(" + ");
  if (!alone && !together) {
    const all = foe.elements.every((v) => v >= 0x80);
    return (
      <Window look="brass" className="px-3 py-1.5 text-[22px] leading-[26px]">
        {all ? "Hit it, or wait." : "No tech ready. Hit it."}
      </Window>
    );
  }
  const main = (alone ?? together)!;
  const size = short ? 48 : 64;
  return (
    <Window look="brass" className="flex items-center gap-3 p-1">
      <span className="flex gap-1.5">
        {main.by.map((b) => (
          <Face key={b.hero} hero={b.hero} name={HEROES[b.hero]!.name} size={main.by.length > 1 ? 44 : size} />
        ))}
      </span>
      <p className="min-w-0 flex-1">
        {nobody && <span className="soft block text-[17px] leading-[18px]">Nobody has that now. Next best:</span>}
        <span className="block text-[25px] leading-[27px]">
          {who(main)}: {main.name ?? "a tech"}
        </span>
        {together && alone && (
          <span className="soft block text-[17px] leading-[20px]">
            Together: <b className="text-ink">{together.name ?? "a tech"}</b>, {who(together)}
          </span>
        )}
      </p>
      <span className="shrink-0 pr-2 text-[21px] text-accent">{cost(main)} MP</span>
    </Window>
  );
}

function Friends({ friends, names }: { friends: Battle["friends"]; names: ReadonlyMap<number, string> }) {
  if (!friends.length) return null;
  return (
    <Window className="flex justify-between gap-2 px-2 text-[18px]">
      {friends.map((f) => (
        <span key={f.id} className={`whitespace-nowrap ${f.hp * 3 < f.maxHp ? "text-danger" : ""}`}>
          {names.get(f.id) ?? HEROES[f.id]!.name} {f.hp > 0 ? `${f.hp}/${f.maxHp}` : "is down"}
        </span>
      ))}
    </Window>
  );
}

function Pendulum() {
  const p = usePicture("pendulum");
  return p ? <img src={p.src} alt="" draggable={false} data-clip className="absolute -top-[120px] right-[4px] w-[52px] opacity-50" /> : null;
}

/** The clock without a monster. */
export function Quiet({
  title,
  text,
  friends = [],
  names = new Map(),
}: {
  title: string;
  text?: string;
  friends?: Battle["friends"];
  names?: ReadonlyMap<number, string>;
}) {
  const [seen, set] = useState(false);
  useEffect(() => set(true), []);
  return (
    <main className="stage absolute inset-0 flex flex-col overflow-hidden">
      <Dial className="-top-3 left-[70px] h-[360px] w-[338px]" />
      <div className={`relative mt-auto p-4 ${seen ? "" : "opacity-0"}`}>
        <h1 className="title text-[32px] leading-[36px]">{title}</h1>
        {text && <p className="soft mt-1">{text}</p>}
        <div className="mt-3">
          <Friends friends={friends} names={names} />
        </div>
      </div>
    </main>
  );
}
