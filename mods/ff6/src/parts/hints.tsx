import { change } from "../settings.ts";

/** Quiet, and the same everywhere, so it never says that there is something to know here. */
export function HintsOff() {
  return (
    <button
      type="button"
      className="-mb-1.5 min-h-touch self-start text-[17px] text-muted underline underline-offset-4"
      onClick={() => change({ hints: true })}
    >
      Hints are off
    </button>
  );
}
