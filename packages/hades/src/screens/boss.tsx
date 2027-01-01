import { fightView, guideRows, nextBoss } from "../logic/bosses.ts";
import { words } from "../logic/words.ts";
import { Backdrop, Figure } from "../parts/pictures.tsx";
import { Vitals } from "../parts/vitals.tsx";
import type { Boss, BossState } from "../protocol.ts";
import { useDisplay } from "../display.ts";
import { useRunView } from "./context.ts";
import { Slots } from "./run.tsx";

const number = (n: number) => n.toLocaleString("en-US");
const percents = (marks: number[]) =>
  words(
    marks.map((m) => `${Math.round(m * 100)}%`),
    "and",
  );

/** Before the fight: what the boss does and when it changes. */
export function NextBossScreen() {
  const { game, build } = useRunView();
  const guide = nextBoss(game, build.run);
  if (!guide)
    return (
      <>
        <Backdrop view="boss" biome={build.run.biome} />
        <main className="absolute inset-y-0 left-0 right-16 flex flex-col justify-center px-6">
          <h2>Next boss</h2>
          <p className="text-[22px] font-extrabold leading-7">You will see who it is when the fight starts</p>
        </main>
      </>
    );
  return (
    <>
      <Backdrop view="boss" biome={build.run.biome} />
      <Figure who={guide.id} x={70} y={38} height={108} className="fade-left" />
      <main className="absolute inset-y-0 left-0 right-16 px-3 pt-2">
        <h4>Next boss</h4>
        <h2>{guide.name}</h2>
        {build.run.nextBossHarder ? (
          <div className="max-w-[300px] space-y-4 pt-6">
            <p className="text-[26px] font-extrabold leading-8">The harder version</p>
            <p className="text-[22px] font-extrabold leading-7">It can have more health and other attacks than usual</p>
          </div>
        ) : guide.phases.length ? (
          <ol className="pt-1">
            {guideRows(guide).map((row) => (
              <li key={row.from} className="flex min-h-[76px] items-center gap-3 border-t border-white/10 first:border-0">
                <b className="w-16 shrink-0 text-right font-display text-[27px] font-medium leading-8 text-good">{row.from}%</b>
                <div className="min-w-0">
                  <h3 className="!text-[25px] !leading-[27px]">{row.title}</h3>
                  <p className="text-[19px] font-bold leading-[22px]">{row.advice}</p>
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <div className="space-y-4 pt-6">
            <p className="text-[26px] font-extrabold leading-8">{number(guide.maxHp)} health</p>
            {guide.marks.length > 0 && (
              <p className="max-w-[300px] text-[22px] font-extrabold leading-7">
                The fight changes at <span className="whitespace-nowrap text-good">{percents(guide.marks)}</span>
              </p>
            )}
            <p className="max-w-[300px] text-lg font-bold leading-6 text-muted">No tips for this boss yet</p>
          </div>
        )}
      </main>
    </>
  );
}

/** During the fight: big, few words, and what comes next. Without hints only the names and bars that the game shows, and your own state. */
export function FightScreen({ boss }: { boss: Boss }) {
  const { game, build, hints } = useRunView();
  const { shows } = useDisplay();
  const fight = fightView(game, boss, hints);
  if (!fight) return null;
  return (
    <>
      <Backdrop view="boss" biome={build.run.biome} />
      <Figure who={fight.boss.id} x={74} y={46} height={118} className="fade-left" />
      <main className="absolute inset-y-0 left-0 right-16 flex flex-col px-3 pb-3 pt-2">
        <h2>{fight.name}</h2>
        <HealthBar boss={fight.boss} hints={hints} />
        {fight.others.map((b, i) => (
          <div key={`${b.id} ${i}`} className="pt-1">
            <h4>{b.short ?? b.name}</h4>
            <HealthBar boss={b} hints={hints} />
          </div>
        ))}
        <dl className="min-h-0 flex-1 pt-2">
          {fight.moves.map((m) => (
            <div key={m.name} className="pb-2">
              <dt className="text-xl font-bold leading-6 text-muted">{m.name}</dt>
              <dd className="text-[31px] font-extrabold leading-9">{m.advice}</dd>
            </div>
          ))}
          {hints && !fight.moves.length && !fight.others.length && (
            <dd className="pt-2 text-[64px] font-extrabold leading-[72px]">{Math.ceil(fight.boss.frac * 100)}%</dd>
          )}
        </dl>
        {!hints && (
          <div className="space-y-4">
            {shows.boons && <Slots />}
            <Vitals run={build.run} />
          </div>
        )}
        {fight.next && (
          <p className="text-2xl font-bold leading-8">
            <b className="mr-1.5 text-good">At {fight.next.at}%</b> {fight.next.text ?? "the fight changes"}
          </p>
        )}
      </main>
    </>
  );
}

/** The game draws a bar without a number, a mark or how many bars there are: those are hints. */
function HealthBar({ boss, hints }: { boss: BossState; hints: boolean }) {
  return (
    <div role="meter" aria-label={boss.name ?? boss.id} aria-valuenow={Math.round(boss.frac * 100)} className="bar mt-1.5 h-[34px] shrink-0">
      <div className={`absolute inset-y-0 left-0 ${boss.immune ? "bar-immune" : "bar-health"}`} style={{ width: `${boss.frac * 100}%` }} />
      {hints && boss.marks.map((m) => <i key={m} className="absolute inset-y-0 w-[3px] bg-[#ffe9b8] shadow-[0_0_4px_#000]" style={{ left: `${m * 100}%` }} />)}
      <b className="absolute inset-y-0 left-3 flex items-center whitespace-nowrap text-2xl font-extrabold leading-none">
        {boss.immune ? "Cannot be hurt" : hints && boss.hp !== undefined && number(boss.hp)}
        {hints && boss.phases !== undefined && boss.phases > 1 && boss.phase !== undefined && (
          <small className="ml-2 rounded bg-black/70 px-1.5 text-lg leading-6">
            Bar {boss.phase} of {boss.phases}
          </small>
        )}
      </b>
      {hints && <b className="absolute inset-y-0 right-4 flex items-center text-2xl font-extrabold leading-none">{Math.ceil(boss.frac * 100)}%</b>}
    </div>
  );
}
