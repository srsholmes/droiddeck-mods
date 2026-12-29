import type { Silence } from "../logic/silence.ts";

/** What stands over the last screen while the game says nothing. */
export function QuietNote({ silence }: { silence: Silence }) {
  if (silence.kind === "live" || silence.kind === "brief") return null;
  if (silence.kind === "old")
    return (
      <div className="border-rim absolute bottom-0 left-0 right-16 z-30 border-t-2 bg-black/90 px-3 py-1.5">
        <h3 className="!text-[23px] !leading-7">{silence.title}</h3>
        <p className="text-[19px] font-bold leading-[22px] text-muted">{silence.text}</p>
      </div>
    );
  return (
    <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-black/70 text-center">
      <h2>{silence.title}</h2>
      <p className="text-xl font-bold">{silence.text}</p>
    </div>
  );
}
