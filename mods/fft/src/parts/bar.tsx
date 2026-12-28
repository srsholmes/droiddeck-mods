export function Bar({ label, value, max, blue, height = 7 }: { label: string; value: number; max: number; blue?: boolean; height?: number }) {
  const share = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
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
      <i style={{ width: `${share * 100}%` }} />
    </span>
  );
}
