import { useLink, useTopic } from "../companion.ts";
import { change, useSettings } from "../settings.ts";

/** What the game side writes while it runs, from the game's folder. */
export const LOG = "droiddeck-companion.log";

const STAGES = { menu: "at the menu", playing: "reading your run", unsupported: "stopped: unknown game version" };

/** The calculator's switch, and how far the link got. */
export function SetupScreen() {
  const { calculator } = useSettings();
  const hello = useTopic("hello");
  const status = useTopic("status");
  const link = useLink();
  const facts = [
    ["Link", link === "stale" ? "no signal" : "connected"],
    ["Mod", hello?.exporter ?? "has not answered"],
    ["Game", hello?.game ?? "unknown version"],
    ["State", status ? STAGES[status.stage] : "nothing heard yet"],
    ["Log", `${LOG}, in the game's folder`],
  ] as const;
  return (
    <main className="h-full overflow-y-auto p-4 text-[22px] leading-tight">
      <button
        type="button"
        role="switch"
        aria-checked={calculator}
        aria-label="Score calculator"
        onClick={() => change({ calculator: !calculator })}
        className="flex min-h-touch w-full items-center justify-between text-[28px]"
      >
        Score calculator
        <span className={`flex h-8 w-16 items-center rounded-full px-1 ${calculator ? "justify-end bg-accent" : "bg-black/40"}`}>
          <i className="h-6 w-6 rounded-full bg-ink" />
        </span>
      </button>
      <p className="text-muted">What the cards you select will score, before you play them.</p>
      {status?.score === false && <p className="mt-2 text-danger">The calculator stopped after three errors. Start the game again to try once more.</p>}
      <dl className="mt-4 space-y-1 border-t border-white/20 pt-3">
        {facts.map(([name, value]) => (
          <div key={name} className="flex gap-3">
            <dt className="w-16 shrink-0 text-muted">{name}</dt>
            <dd className="min-w-0 break-words">{value}</dd>
          </div>
        ))}
      </dl>
    </main>
  );
}
