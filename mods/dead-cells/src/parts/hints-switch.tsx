import { change, useSettings } from "../settings.ts";

/** The one switch for what the game has not shown the player itself. */
export function HintsSwitch() {
  const { hints } = useSettings();
  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        aria-pressed={hints}
        onClick={() => change({ hints: !hints })}
        className={`outlined frame min-h-touch flex-none whitespace-nowrap px-4 text-xl ${hints ? "text-accent" : ""}`}
      >
        {hints ? "Hints: on" : "Hints: off"}
      </button>
      <p className="outlined text-base leading-5 text-muted">Adds the timed doors ahead with a countdown, and the ways you have not taken on the map.</p>
    </div>
  );
}
