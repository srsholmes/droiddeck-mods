/** A number as the game's HUD writes it: always as many digits, those in front unlit. */
export function Count({ value, digits = 1, red, className = "" }: { value: number; digits?: number; red?: boolean; className?: string }) {
  const text = String(value);
  return (
    <span className={`font-hud whitespace-nowrap leading-[0.86] ${className}`}>
      {text.length < digits && (
        <span aria-hidden className="unlit">
          {"0".repeat(digits - text.length)}
        </span>
      )}
      <span className={red ? "red" : "glow text-accent"}>{text}</span>
    </span>
  );
}
