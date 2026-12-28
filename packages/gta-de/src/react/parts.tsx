import type { Stop } from "../logic/road.ts";

const STAR = "M12 1.6l3.1 6.9 7.5.8-5.6 5 1.6 7.4L12 17.9l-6.6 3.8L7 14.3l-5.6-5 7.5-.8z";

/** The wanted level: the lit stars, and the others only while there is one. */
export function Stars({ lit, className = "" }: { lit: number; className?: string }) {
  if (!lit) return null;
  return (
    <div role="img" aria-label={`Wanted level ${lit} of 6`} className={`flex ${className}`}>
      {Array.from({ length: 6 }, (_, i) => (
        <svg key={i} viewBox="0 0 24 24" className="h-full overflow-visible">
          <path d={STAR} strokeWidth={5} strokeLinejoin="round" className="fill-ink stroke-ink" />
          <path d={STAR} className={i < lit ? "fill-accent" : "fill-ink"} />
        </svg>
      ))}
    </div>
  );
}

/** A thick inked bar with its number. */
export function Bar({ label, value, max, className }: { label: string; value: number; max: number; className: string }) {
  const part = Math.max(0, Math.min(1, value / max));
  return (
    <div role="meter" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={max} className="flex items-center gap-2">
      <div className="h-4 flex-1 border-[3px] border-ink bg-ground">
        <div className={`h-full ${className}`} style={{ width: `${part * 100}%` }} />
      </div>
      <span className="outlined min-w-[2.6em] font-number text-lg leading-none">{value}</span>
    </div>
  );
}

/** A big switch: what it does, and what it gives away. */
export function Toggle({ on, onChange, title, text }: { on: boolean; onChange: (on: boolean) => void; title: string; text: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex min-h-[56px] w-full items-center gap-3 text-left">
      <span className={`relative h-9 w-16 shrink-0 border-[3px] border-ink ${on ? "bg-accent" : "bg-ink/25"}`}>
        <span className={`absolute inset-y-0 w-7 border-ink bg-ground ${on ? "right-0 border-l-[3px]" : "left-0 border-r-[3px]"}`} />
      </span>
      <span>
        <span className="block text-lg font-bold leading-tight">{title}</span>
        <span className="block text-sm leading-tight">{text}</span>
      </span>
    </button>
  );
}

const LOOK = { done: "bg-ink text-ground", now: "bg-accent text-ink", todo: "bg-ground text-ink", failed: "bg-danger text-ground" } as const;
const SIGN = { done: "✓", now: "", todo: "", failed: "!" } as const;

/** The way into the game as a road with stops. */
export function RoadLine({ stops }: { stops: readonly Stop[] }) {
  return (
    <ol className="flex flex-col">
      {stops.map(({ name, mark }, i) => (
        <li key={name} className="relative flex h-11 items-center gap-3" aria-current={mark === "now" ? "step" : undefined}>
          {i > 0 && <span className={`absolute -top-3 left-[11px] h-6 w-1.5 ${mark === "todo" ? "bg-ink/30" : "bg-ink"}`} />}
          <span className={`relative flex h-7 w-7 items-center justify-center rounded-full border-[3px] border-ink text-sm font-bold ${LOOK[mark]}`}>
            {SIGN[mark]}
          </span>
          <span className={`text-lg leading-tight ${mark === "now" || mark === "failed" ? "font-bold" : mark === "todo" ? "opacity-70" : ""}`}>{name}</span>
        </li>
      ))}
    </ol>
  );
}
