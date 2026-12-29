import { change } from "./settings.ts";

/** Quiet, and the same everywhere, so it never says that there is something to know here. */
export function HintsOff({ className = "" }: { className?: string }) {
  return (
    <button
      type="button"
      onClick={() => change({ hints: true })}
      className={`soft min-h-[44px] self-start px-1 text-[17px] underline decoration-white/40 underline-offset-4 ${className}`}
    >
      Hints are off
    </button>
  );
}
