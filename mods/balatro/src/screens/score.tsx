import { dollars, number } from "../logic/number.ts";
import { caution, verdict, type Verdict } from "../logic/verdict.ts";
import { PlayingCard } from "../parts/playing-card.tsx";
import { Steps } from "../parts/steps.tsx";
import type { Score, Table } from "../protocol.ts";

const TONES = { beats: "text-[#6fe39a]", chance: "text-accent", short: "text-white" } as const;

/** What the selected cards will score, how it adds up, and what that means for the blind. */
export function ScoreScreen({ score, table }: { score: Score; table: Table }) {
  if (score.cards.length === 0) return <Nothing table={table} />;
  if (score.why === "hidden")
    return <Words title="Something is face down" text="The score would tell you what it is, so it is not shown." cards={score.cards} />;
  if (score.why === "failed")
    return <Words title="No score for this hand" text="The count went wrong. Setup names the log that says why." cards={score.cards} />;
  const means = verdict(score, table);
  const note = caution(score);
  return (
    <main className="flex h-full flex-col gap-3 p-3 landscape:flex-row">
      <section className="flex min-w-0 shrink-0 flex-col justify-between gap-2 landscape:flex-1 landscape:shrink landscape:gap-1 [&>*]:shrink-0">
        <div className="flex items-center gap-1.5">
          {score.cards.map((card, i) => (
            <PlayingCard key={i} card={card} />
          ))}
        </div>
        <h1 className="truncate text-[26px] leading-none">
          {score.hand} {score.level !== undefined && <span className="text-muted">lvl {score.level}</span>}
        </h1>
        <Sum score={score} />
        <Total score={score} />
        {score.why === "forbidden" ? (
          <p className="text-[22px] leading-tight text-danger">The boss does not let this hand score{table.rule ? `: ${table.rule}` : "."}</p>
        ) : (
          means && <Means means={means} />
        )}
        {note && <p className="text-[18px] leading-tight text-muted">{note}</p>}
      </section>
      <section className="min-h-0 min-w-0 flex-1 rounded-lg bg-black/25 p-2 landscape:max-w-[222px]">
        <Steps steps={score.steps ?? []} more={score.more} />
      </section>
    </main>
  );
}

/** Chips times mult, with luck when there is a choice. */
function Sum({ score }: { score: Score }) {
  if (score.chips === undefined || score.mult === undefined) return null;
  return (
    <p className="flex items-center gap-2 text-[30px] leading-none">
      <span className="block-shadow min-w-0 flex-1 truncate rounded-lg bg-[#009dff] px-2 py-1 text-right">{number(score.chips)}</span>
      <span className="text-danger">X</span>
      <span className="block-shadow min-w-0 flex-1 truncate rounded-lg bg-danger px-2 py-1">{number(score.mult)}</span>
    </p>
  );
}

function Total({ score }: { score: Score }) {
  const { low, high, money, moneyHigh } = score;
  const most = high === undefined ? "naneinf" : number(high);
  const text = low === undefined || low === high ? most : `${number(low, 1e9)} to ${number(high ?? Infinity, 1e9)}`;
  const size = text.length <= 9 ? "text-[64px]" : text.length <= 13 ? "text-[48px]" : text.length <= 18 ? "text-[36px]" : "text-[26px]";
  const earned =
    money !== moneyHigh && moneyHigh !== undefined
      ? `${dollars(money ?? 0)} to ${dollars(moneyHigh)}`
      : money
        ? `${money > 0 ? "+" : ""}${dollars(money)}`
        : undefined;
  return (
    <p className="flex flex-wrap items-baseline gap-x-3 leading-none">
      <strong className={`whitespace-nowrap font-normal leading-[0.85] ${size}`}>{text}</strong>
      {earned && <span className="text-[22px] text-[#f3b958]">{earned}</span>}
    </p>
  );
}

/** The blind's score as a bar: what you have, what this hand adds for certain, and what luck could add. */
function Means({ means }: { means: Verdict }) {
  const width = (x: number) => ({ width: `${x * 100}%` });
  return (
    <div>
      <div className="relative h-3 overflow-hidden rounded bg-black/40">
        <i className="absolute inset-y-0 left-0 bg-accent/60" style={width(means.high)} />
        <i className="absolute inset-y-0 left-0 bg-[#6fe39a]" style={width(means.low)} />
        <i className="absolute inset-y-0 left-0 bg-white" style={width(means.now)} />
      </div>
      <p className={`mt-1 text-[20px] leading-tight ${TONES[means.kind]}`}>{means.text}</p>
    </div>
  );
}

function Words({ title, text, cards }: { title: string; text: string; cards: Score["cards"] }) {
  return (
    <main className="flex h-full flex-col justify-center gap-3 p-6">
      <div className="flex gap-1.5">
        {cards.map((card, i) => (
          <PlayingCard key={i} card={card} />
        ))}
      </div>
      <h1 className="text-[34px] leading-none">{title}</h1>
      <p className="text-[22px] leading-tight text-muted">{text}</p>
    </main>
  );
}

const PLACES: Record<Table["place"], string> = {
  hand: "Select cards to see what they score",
  scoring: "Counting",
  shop: "In the shop",
  blinds: "Choosing a blind",
  won: "Blind beaten",
  over: "The run is over",
  pack: "Opening a pack",
  other: "Select cards to see what they score",
};

function Nothing({ table }: { table: Table }) {
  const { last, rule } = table;
  return (
    <main className="flex h-full flex-col justify-center gap-3 p-6">
      <h1 className="text-[34px] leading-none">{PLACES[table.place]}</h1>
      {rule && <p className="text-[24px] leading-tight text-danger">{rule}</p>}
      {last && (
        <p className="text-[24px] leading-tight text-muted">
          Your last hand scored <span className="text-ink">{number(last.score)}</span>
          {last.right === false && ". That is not what this page said: please report it, with the log named in Setup"}.
        </p>
      )}
    </main>
  );
}
