import { useHints } from "../hints.ts";

export function HintsSwitch() {
  const { hints, change } = useHints();
  return (
    <div className="flex shrink-0 items-center gap-3">
      <button
        type="button"
        aria-pressed={hints}
        onClick={() => change(!hints)}
        className={`min-h-[48px] shrink-0 whitespace-nowrap rounded-md border-2 bg-black/60 px-3 text-[22px] font-extrabold ${hints ? "border-accent text-good" : "border-rim"}`}
      >
        {hints ? "Hints: on" : "Hints: off"}
      </button>
      <p className="text-[17px] font-bold leading-5 text-muted">Adds the boons to aim for, what each door and offer does for them, the next boss and tips.</p>
    </div>
  );
}
