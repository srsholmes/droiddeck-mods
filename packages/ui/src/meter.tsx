import { fraction } from "./fraction.ts";

/** A labelled bar: health, magic, a timer. */
export function Meter({ label, value, max, className = "bg-accent" }: { label: string; value: number; max: number; className?: string }) {
  return (
    <div role="meter" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={max}>
      <div className="flex justify-between text-lg">
        <span className="text-muted">{label}</span>
        <span className="font-bold tabular-nums">
          {value} / {max}
        </span>
      </div>
      <div className="h-3 rounded bg-panel">
        <div className={`h-full rounded ${className}`} style={{ width: `${fraction(value, max) * 100}%` }} />
      </div>
    </div>
  );
}
