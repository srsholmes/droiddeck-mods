import type { TopicData } from "@mods/kit";
import { blocks, done, found, title, type Line, type Tally } from "../logic/mission.ts";
import { Picture, usePicture, useWords } from "../parts/art.tsx";
import type { protocol } from "../protocol.ts";
import { useSettings } from "../settings.ts";

type Data<K extends "mission" | "vitals" | "gear" | "counts"> = TopicData<typeof protocol, K>;
interface Props {
  mission: Data<"mission">;
  vitals: Data<"vitals"> | undefined;
  gear: Data<"gear"> | undefined;
  counts: Data<"counts"> | undefined;
}

/** What to do here, and what is in your pockets. */
export function MissionScreen({ mission, vitals, gear, counts }: Props) {
  const { hints } = useSettings();
  const painting = usePicture("mission", mission.image);
  const name = title(mission, useWords());
  const goals = blocks(mission.goals);
  const [here, tally] = [found(counts, hints), done(counts, hints)];
  return (
    <main className="flex h-full flex-col">
      <div className="flex min-h-0 flex-1 portrait:flex-col">
        <header data-clip className="relative w-[204px] shrink-0 portrait:h-[104px] portrait:w-full portrait:overflow-hidden">
          {painting && <img src={painting} alt="" draggable={false} className="painting" />}
          {name && (
            <h1 className="absolute bottom-3 left-0 max-w-full portrait:bottom-2">
              <span className="ink-strip block py-2 pl-4 pr-5 font-display text-[27px] uppercase leading-[27px]">{name}</span>
            </h1>
          )}
        </header>
        <div className="scroll fade min-h-0 min-w-0 flex-1 pb-6 pl-1 pr-4 pt-4 portrait:pl-4 portrait:pt-1">
          {goals.length === 0 && <p className="pt-2 text-[21px] text-muted">Nothing to do right now.</p>}
          {goals.map((g, i) => (
            <section key={i} className="mb-4">
              <h2 className={`mb-1 flex items-baseline gap-2 font-display text-[25px] leading-[27px] ${g.state === "active" ? "" : "text-muted"}`}>
                <Mark state={g.state} />
                <span className="min-w-0 flex-1">{g.title}</span>
                {g.optional && <Optional />}
              </h2>
              {g.open.map((t, k) => (
                <p key={k} className="paper mb-1.5 flex items-baseline gap-2 py-2 pl-4 pr-5 text-[20px] leading-[23px]">
                  <Words line={t} />
                </p>
              ))}
              {g.over.map((t, k) => (
                <p key={k} className="flex items-baseline gap-2 py-0.5 text-[18px] leading-[21px] text-muted">
                  <Mark state={t.state} />
                  <Words line={t} />
                </p>
              ))}
            </section>
          ))}
          <Tallies title="Found in this mission" rows={here} />
          <Tallies title="The end screen will count" rows={tally} />
        </div>
      </div>
      <Pockets vitals={vitals} gear={gear} />
    </main>
  );
}

function Words({ line }: { line: Line }) {
  return (
    <>
      <span className="min-w-0 flex-1">{line.text}</span>
      {line.status && <b className="shrink-0 font-display text-[21px]">{line.status}</b>}
      {line.optional && <Optional />}
    </>
  );
}
const Optional = () => <span className="shrink-0 font-body text-[16px] italic opacity-80">optional</span>;

/** A tick or a cross for what is over, with the word for those who can't tell the colours. */
function Mark({ state }: { state: Line["state"] }) {
  if (state === "active") return null;
  return state === "done" ? <b aria-label="done">✓</b> : <b className="text-danger">✕ failed</b>;
}

function Tallies({ title, rows }: { title: string; rows: Tally[] }) {
  if (!rows.length) return null;
  return (
    <section className="mb-3 border-t border-ink/20 pt-2">
      <h2 className="font-display text-[19px] uppercase leading-[23px] text-muted">{title}</h2>
      <dl className="flex flex-wrap gap-x-5">
        {rows.map((r) => (
          <div key={r.name} className="flex items-baseline gap-2 text-[18px] leading-[25px]">
            <dt className="text-muted">{r.name}</dt>
            <dd className="font-display text-[22px]">{r.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** Health and mana, and what is spent most. Each part only when it is known. */
function Pockets({ vitals, gear }: Pick<Props, "vitals" | "gear">) {
  const things = [
    ["HealthElixir", "Health elixirs", vitals?.healthElixirs],
    ["ManaElixir", "Mana elixirs", vitals?.manaElixirs],
    ["Rune", "Runes", gear?.runes],
    ["Money", "Coins", gear?.coins],
  ] as const;
  return (
    <footer className="ink-band flex h-[54px] shrink-0 items-center gap-4 px-4 portrait:gap-2 portrait:px-2">
      <div className="flex w-[150px] shrink-0 flex-col gap-1.5 portrait:w-[92px]">
        <Bar now={vitals?.health} max={vitals?.maxHealth} word="Health" className="bg-[rgb(var(--blood))]" />
        <Bar now={vitals?.mana} max={vitals?.maxMana} word="Mana" className="bg-[rgb(var(--whale))]" />
      </div>
      <div className="flex min-w-0 flex-1 items-center justify-between gap-2">
        {things.map(([icon, label, n]) =>
          n === undefined ? null : (
            <span key={icon} aria-label={`${label}: ${n}`} className="flex flex-1 items-center justify-end gap-1.5 portrait:gap-0.5">
              <Picture kind="item" name={icon} label={label} size={40} />
              <b className="font-display text-[25px]">{n}</b>
            </span>
          ),
        )}
      </div>
    </footer>
  );
}
function Bar({ now, max, word, className }: { now: number | undefined; max: number | undefined; word: string; className: string }) {
  if (now === undefined || !max) return null;
  return (
    <div className="flex items-center gap-2" aria-label={`${word}: ${now} of ${max}`}>
      <span className="h-[11px] flex-1 bg-black/70">
        <span className={`block h-full ${className}`} style={{ width: `${Math.min(100, (100 * now) / max)}%` }} />
      </span>
      <b className="w-7 text-right font-display text-[18px] leading-[18px]">{now}</b>
    </div>
  );
}
