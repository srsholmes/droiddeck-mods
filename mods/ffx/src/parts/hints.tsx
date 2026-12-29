import { change } from "./settings.ts";

/** Quiet, and the same everywhere, so it never says that there is something to know here. */
export function HintsOff({ className = "" }: { className?: string }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation(); // on the map a tap beside it changes the scale
        change({ hints: true });
      }}
      className={`say min-h-[44px] px-2.5 text-[16px] text-muted underline decoration-white/40 underline-offset-4 ${className}`}
    >
      Hints are off
    </button>
  );
}
