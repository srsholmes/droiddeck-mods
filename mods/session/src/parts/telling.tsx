import { change, LEVELS, useSettings, type Telling } from "../settings.ts";

const WORDS: Record<Telling, string> = { hidden: "Hidden", show: "Show spots", reveal: "Reveal tricks" };

/** How much of the quiz is told. On the page of the spots and in Setup. */
export function TellingSwitch() {
  const { spots } = useSettings();
  return (
    <div role="radiogroup" aria-label="Spots and tricks" className="grid grid-cols-3 gap-2">
      {LEVELS.map((l) => (
        <button
          key={l}
          type="button"
          role="radio"
          aria-checked={spots === l}
          onClick={() => change({ spots: l })}
          className={`chip min-h-[46px] text-[21px] font-bold leading-6 ${spots === l ? "chip-on" : ""}`}
        >
          {WORDS[l]}
        </button>
      ))}
    </div>
  );
}
