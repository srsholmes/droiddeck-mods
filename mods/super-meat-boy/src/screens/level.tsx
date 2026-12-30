import { clock } from "@mods/ui";
import { numberOf, recordOf } from "../logic/levels.ts";
import { padOf, recordsOf, type Facts, type Progress } from "../logic/save.ts";
import { missing, seconds } from "../logic/time.ts";
import { verdict, type Here, type Result } from "../logic/view.ts";
import { Fact } from "../parts/facts.tsx";
import { APlus, Bandage } from "../parts/icons.tsx";

interface Props {
  place: Here;
  result: Result | undefined;
  progress: Progress | undefined;
  facts: Facts | undefined;
}

/** The level being played: the time to beat, and at Bandage Girl what it came to. */
export function LevelScreen({ place, result, progress, facts }: Props) {
  const pad = padOf(place, progress ? recordsOf(progress) : new Map(), facts);
  const timed = recordOf(place) !== undefined; // not so for bosses and glitch levels
  const told = result && verdict(result, pad.par);
  const lacks = result && pad.par !== undefined ? missing(result.time, pad.par) : undefined;
  return (
    <main className="flex min-h-0 flex-1 flex-col px-4 pt-2">
      <header className="flex shrink-0 items-baseline gap-3">
        <h1 className="shrink-0 text-[32px] leading-tight">{numberOf(place)}</h1>
        {pad.name && <p className="min-w-0 truncate text-[22px] text-muted">{pad.name}</p>}
      </header>
      {result && told ? (
        <section key={`${result.time}`} className="relative grid min-h-0 flex-1 place-content-center justify-items-center">
          <Splat />
          <div className="relative flex items-center gap-4">
            <p className="text-[92px] portrait:text-[72px] leading-none">{seconds(result.time)}</p>
            {told.aPlus && <APlus className="h-[72px] w-[84px] portrait:h-[54px] portrait:w-[63px]" />}
          </div>
          <p className="relative mt-1 text-[27px]">
            {told.words}
            {told.by !== undefined && told.by >= 0.005 && (told.words === "New best" ? `, by ${seconds(told.by)}` : `, ${seconds(told.by)} behind`)}
          </p>
          <p className="relative mt-1 flex min-h-[28px] items-center gap-3 text-[21px]">
            {lacks !== undefined && <span className="text-gold">{seconds(lacks)} to an A+</span>}
            {told.firstAPlus && place.world === 0 && <span className="text-gold">Dark level opened</span>}
            {result.bandage && (
              <span className="flex items-center gap-2">
                <Bandage className="h-7 w-7" /> Bandage
              </span>
            )}
          </p>
        </section>
      ) : (
        <section className="flex min-h-0 flex-1 items-center justify-around gap-4">
          {timed && progress && (
            <Big word="Your best" value={pad.best === undefined ? "none yet" : seconds(pad.best)} small={pad.best === undefined} aPlus={pad.aPlus} />
          )}
          {!timed && <p className="text-[24px] text-muted">The game keeps no best time here</p>}
          {timed && !progress && pad.par === undefined && <p className="text-[24px] text-muted">Your save could not be read</p>}
          {pad.par !== undefined && <Big word="A+ is under" value={seconds(pad.par)} tone="text-gold" />}
        </section>
      )}
      <dl className="shade mb-2 flex shrink-0 justify-around px-4 py-2 text-center">
        {place.deaths !== undefined && <Fact word="Deaths here">{place.deaths.toLocaleString("en")}</Fact>}
        {place.seconds !== undefined && <Fact word="Time here">{clock(place.seconds)}</Fact>}
        {progress && <Fact word="Deaths in all">{progress.deaths.toLocaleString("en")}</Fact>}
      </dl>
    </main>
  );
}

const Big = ({ word, value, tone = "", small = false, aPlus = false }: { word: string; value: string; tone?: string; small?: boolean; aPlus?: boolean }) => (
  <div className="text-center">
    <p className="flex items-center justify-center gap-2 text-[23px] text-muted">
      {word}
      {aPlus && <APlus className="h-[24px] w-[28px]" />}
    </p>
    <p className={`leading-none ${small ? "text-[40px]" : "text-[74px] portrait:text-[60px]"} ${tone}`}>{value}</p>
  </div>
);

/** The page's one movement: it lands once with each result. */
const Splat = () => (
  <svg viewBox="0 0 400 200" aria-hidden className="splat absolute left-1/2 top-1/2 h-[250px] w-[500px] max-w-none portrait:h-[190px] portrait:w-[380px]">
    <path
      fill="url(#blood)"
      d="M198 30C226 20 236 44 262 38 292 31 300 8 322 18 340 28 316 48 330 60 350 70 384 58 386 76 386 94 348 88 340 102 336 118 372 134 358 148 342 160 318 134 298 142 280 152 292 184 272 188 254 190 254 158 232 156 208 154 204 178 184 174 168 168 178 150 160 146 134 142 118 172 98 162 82 150 106 134 94 122 78 112 34 128 28 108 26 90 68 96 76 80 80 64 44 48 58 36 74 26 92 52 114 48 142 42 164 42 198 30Z"
    />
    <g fill="#a3100d">
      <circle cx="36" cy="150" r="8" />
      <circle cx="372" cy="30" r="7" />
      <circle cx="350" cy="180" r="9" />
      <circle cx="140" cy="12" r="6" />
      <circle cx="16" cy="62" r="5" />
    </g>
  </svg>
);
