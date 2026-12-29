import { change, useSettings } from "../settings.ts";

/** Quiet, and the same everywhere, so it never says that there is something to know here. */
export function HintsOff({ className = "" }: { className?: string }) {
  return (
    <button
      type="button"
      onClick={() => change({ hints: true })}
      className={`min-h-[44px] px-1 text-base font-medium text-muted underline decoration-white/40 underline-offset-4 ${className}`}
    >
      Hints are off
    </button>
  );
}

/** The switch on the Setup screen. */
export function HintsSwitch() {
  const { hints } = useSettings();
  return (
    <div className="flex items-center gap-3">
      <div className="min-w-0 flex-1">
        <h2 className="text-2xl font-bold leading-none">Hints</h2>
        <p className="mt-1 text-[15px] leading-tight text-muted">
          Adds things left to take, all exits, save points and last chances to the map, and enemies' HP, weak points, loot and the best spell to fights.
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={hints}
        aria-label="Hints"
        onClick={() => change({ hints: !hints })}
        className={`h-12 w-[72px] shrink-0 rounded-lg border-2 text-xl font-bold ${hints ? "border-accent bg-accent/20 text-accent" : "border-white/50 bg-black/30 text-muted"}`}
      >
        {hints ? "On" : "Off"}
      </button>
    </div>
  );
}
