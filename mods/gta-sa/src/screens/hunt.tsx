import { left, metres, nearestLeft, type Group, type Player } from "@mods/gta-de";
import { Toggle } from "@mods/gta-de/react";
import { KINDS } from "../data/hunt.ts";

interface Props {
  groups: Group[];
  /** What can't be read: hello.missing. */
  missing: string[];
  me?: Player;
  show: boolean;
  onShow: (on: boolean) => void;
}

/** What is still out there: counts always, places only when asked. */
export function HuntScreen({ groups, missing, me, show, onShow }: Props) {
  const known = groups.filter((g) => KINDS[g.kind] && left(g) !== undefined);
  const near = show && me ? nearestLeft(known, me, new Set(Object.keys(KINDS)), 12) : [];
  const never = missing.includes("pickups") && (missing.includes("tags") || missing.includes("tag-count"));
  const first = known.find((g) => left(g)! > 0) ?? known[0];
  return (
    <main className="relative flex h-full flex-col gap-1.5 bg-[linear-gradient(100deg,rgb(var(--panel)),rgb(var(--ground))_60%)] p-3">
      <Bricks />
      <h1 className="font-display text-[34px] leading-none">Still out there</h1>
      {!known.length && (
        <p className="my-auto text-lg">
          {never ? "What is left can't be read from this game. Setup says why." : "Nothing to count yet. It appears once your save is loaded."}
        </p>
      )}
      {show ? (
        <>
          <p className="flex flex-wrap gap-x-4 text-lg font-bold leading-snug">
            {known.map((g) => (
              <span key={g.kind} className="flex items-center gap-1.5">
                <Diamond kind={g.kind} />
                {left(g)} {KINDS[g.kind]!.name.toLowerCase()}
              </span>
            ))}
          </p>
          <ol className="min-h-0 flex-1 overflow-y-auto border-y-[3px] border-ink" aria-label="Nearest first">
            {!me && known.length > 0 && <li className="py-3 text-lg">Step out and the nearest are listed here.</li>}
            {near.map((f, i) => (
              <li
                key={`${f.kind}${f.x},${f.y}`}
                className={`flex items-center gap-3 border-b-2 border-ink/20 ${i ? "h-11 text-lg" : "h-16 text-xl font-bold"}`}
              >
                <Diamond kind={f.kind} big={!i} />
                <span className={`font-number ${i ? "w-[88px] text-lg" : "w-[120px] text-[26px]"}`}>{metres(f.metres)}</span>
                <span className="flex-1 leading-tight">
                  {f.way}
                  {!i && <span className="block text-base font-semibold">{KINDS[f.kind]!.hint}</span>}
                </span>
              </li>
            ))}
          </ol>
        </>
      ) : (
        first && (
          <div className="flex min-h-0 flex-1 items-center gap-3">
            <div className="w-[52%] self-start pt-3">
              <p className="font-number text-[116px] leading-none tracking-tighter text-danger [text-shadow:3px_3px_0_rgb(var(--ink))] portrait:text-[76px]">
                {left(first)}
              </p>
              <p className="mb-3 text-[28px] font-bold leading-none">{KINDS[first.kind]!.name}</p>
              <Tally n={left(first)!} />
            </div>
            <ul className="flex min-w-0 flex-1 flex-col justify-evenly gap-2.5 pt-3">
              {known
                .filter((g) => g !== first)
                .map((g) => (
                  <li key={g.kind}>
                    <p className="mb-1.5 flex items-baseline gap-2 leading-none">
                      <span className="font-number text-[32px]">{left(g)}</span>
                      <span className="text-lg font-bold">{KINDS[g.kind]!.name}</span>
                    </p>
                    <Tally n={left(g)!} />
                  </li>
                ))}
            </ul>
          </div>
        )
      )}
      <div className="relative border-[3px] border-ink bg-panel px-5 shadow-[4px_4px_0_rgb(var(--ink))]">
        {["left-1 top-1", "right-1 top-1", "bottom-1 left-1", "bottom-1 right-1"].map((at) => (
          <span key={at} className={`absolute h-1.5 w-1.5 rounded-full bg-ink ${at}`} />
        ))}
        <Toggle
          on={show}
          onChange={onShow}
          title="Show me where"
          text={show ? "The nearest are listed here and all are on the map." : "Spoiler: shows the place of each one that is left."}
        />
      </div>
    </main>
  );
}

const Diamond = ({ kind, big }: { kind: string; big?: boolean }) => (
  <svg viewBox="0 0 20 20" className={`shrink-0 ${big ? "h-7 w-7" : "h-4 w-4"}`} aria-hidden>
    <path d="M10 2l8 8-8 8-8-8z" fill={KINDS[kind]!.colour} stroke="#1b1812" strokeWidth={3} strokeLinejoin="round" />
  </svg>
);

/** Strokes on a wall, one for each, five to a bundle. */
function Tally({ n }: { n: number }) {
  const bundle = Array.from({ length: Math.ceil(n / 5) }, (_, i) => Math.min(5, n - 5 * i));
  return (
    <div aria-hidden className="flex flex-wrap gap-x-1 gap-y-1">
      {bundle.map((strokes, i) => (
        <svg key={i} viewBox="0 0 24 20" className="h-[18px] w-[21px] stroke-ink" strokeWidth={2.6} strokeLinecap="round" fill="none">
          {Array.from({ length: Math.min(4, strokes) }, (_, k) => (
            <path key={k} d={`M${4 + k * 5 + ((i + k) % 2)} ${2 + ((i * k) % 2)}L${3.4 + k * 5} ${18 - ((i + k) % 3)}`} />
          ))}
          {strokes === 5 && <path d={`M2 ${15 - (i % 2)}L22 ${5 + (i % 3)}`} />}
        </svg>
      ))}
    </div>
  );
}

/** A corner where the plaster has come off. */
const Bricks = () => (
  <svg viewBox="0 0 150 56" className="pointer-events-none absolute right-0 top-0 h-14 w-[150px]" aria-hidden>
    <path d="M4 0c10 6 20 6 28 14 10 8 26 4 36 14 12 10 30 6 40 16 12 8 28 4 42 12V0z" className="fill-danger" />
    <path
      d="M20 12h130M52 26h98M96 40h54M44 0v12M78 0v12M112 0v12M62 12v14M95 12v14M129 12v14M112 26v14M141 26v14M128 40v14"
      stroke="#1b1812"
      strokeWidth="2.5"
    />
    <path d="M4 0c10 6 20 6 28 14 10 8 26 4 36 14 12 10 30 6 40 16 12 8 28 4 42 12" fill="none" stroke="#1b1812" strokeWidth="4" />
  </svg>
);
