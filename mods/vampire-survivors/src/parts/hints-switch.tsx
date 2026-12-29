import { change, useSettings } from "../settings.ts";

/** The one switch for everything the game has not told the player itself. */
export function HintsSwitch() {
  const { hints } = useSettings();
  return (
    <div className="window flex shrink-0 items-center gap-3 px-3 py-1">
      <button type="button" aria-pressed={hints} onClick={() => change({ hints: !hints })} className="min-h-touch shrink-0 whitespace-nowrap text-[19px]">
        <i className={`lamp ${hints ? "lamp-now" : ""}`} />
        {hints ? "Hints: on" : "Hints: off"}
      </button>
      <span className="text-[15px] leading-tight text-muted">Adds evolutions, where each level-up card leads, our pick, and the coming chests and swarms.</span>
    </div>
  );
}
