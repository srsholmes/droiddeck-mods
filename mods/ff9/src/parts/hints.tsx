import { change } from "../settings.ts";

/** Quiet, and the same in every fight, so it never says that there is something to know here. */
export function HintsOff({ className = "" }: { className?: string }) {
  return (
    <button
      type="button"
      onClick={() => change({ hints: true })}
      className={`shade min-h-[44px] px-1 text-[17px] font-medium text-muted underline decoration-white/40 underline-offset-4 ${className}`}
    >
      Hints are off
    </button>
  );
}
