import { fraction } from "@mods/ui";

export function Bar({ label, value, max, blue, height = 7 }: { label: string; value: number; max: number; blue?: boolean; height?: number }) {
  return (
    <span
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      className={`bar block ${blue ? "bar-blue" : ""}`}
      style={{ height }}
    >
      <i style={{ width: `${fraction(value, max) * 100}%` }} />
    </span>
  );
}
