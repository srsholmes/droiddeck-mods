import type { Feat, Spot } from "../logic/quiz.ts";

const Tick = ({ done }: { done: boolean }) => (
  <svg viewBox="0 0 26 26" width={26} height={26} className="mt-0.5 shrink-0" role="img" aria-label={done ? "done" : "to do"}>
    <rect x="3" y="5" width="18" height="18" fill="none" stroke="#3b3122" strokeWidth="2" />
    {done && <path d="M6 13l5 6L23 2" fill="none" stroke="#1f3f95" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />}
  </svg>
);

const told = (f: Feat) => (
  <span className="min-w-0 flex-1 break-words">
    <span className="block text-[22px] font-bold leading-6">{f.what}</span>
    <span className="block text-[18px] leading-[22px] opacity-80">{[f.who, f.where].filter(Boolean).join(", ")}</span>
  </span>
);

/** What can be said about a spot without giving anything away. */
export const ask = ({ done, feats }: Spot) => {
  if (done === feats.length) return feats.length === 1 ? "Done. That was the only one." : "All done. Nothing left here.";
  if (feats.length === 1) return "Can you do it?";
  return done ? "Can you do the rest?" : "Can you do them?";
};

/** The tricks of one spot: those that were done in full, the others as blank lines until they are revealed. */
export function Feats({ spot, revealed, onReveal }: { spot: Spot; revealed: boolean; onReveal: () => void }) {
  const list = [...spot.feats].sort((a, b) => Number(b.done) - Number(a.done));
  const left = spot.feats.length - spot.done;
  return (
    <>
      <div className="flex shrink-0 items-center justify-between gap-3 px-4 py-1.5">
        <p className="min-w-0 text-[21px] font-bold leading-6">
          <span className="font-marker text-[24px]">
            {spot.done} of {spot.feats.length}
          </span>{" "}
          {ask(spot)}
        </p>
        {!revealed && left > 0 && (
          <button type="button" onClick={onReveal} className="chip min-h-[46px] shrink-0 px-4 text-[21px] font-bold">
            Reveal
          </button>
        )}
      </div>
      <ol className="min-h-0 flex-1 overflow-y-auto border-t-2 border-[#8a7654]/50 pb-1">
        {list.map((f, i) => (
          <li key={f.id} className={`label-row flex min-h-[40px] items-start gap-3 px-4 py-1.5 ${f.done ? "trophy" : ""}`}>
            <Tick done={f.done} />
            {f.done || revealed ? (
              told(f)
            ) : (
              <span className="flex min-w-0 flex-1 items-center gap-3 self-center" aria-label="A trick you have not done">
                <span className="font-marker text-[22px] leading-6">?</span>
                <span className={`blank ${["w-3/5", "w-2/5", "w-1/2"][i % 3]}`} />
              </span>
            )}
          </li>
        ))}
      </ol>
    </>
  );
}
