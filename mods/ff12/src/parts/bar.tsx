import { fraction } from "@mods/ui";
import { health } from "../logic/party.ts";

/** Health turns amber at half and red at a quarter, where the game itself warns. */
export function Bar({ now, max, look, className = "" }: { now: number | undefined; max: number | undefined; look?: "mp" | "foe"; className?: string }) {
  if (now === undefined || !max) return <div className={`bar ${className}`} />;
  const tone = look ?? health(now, max);
  return (
    <div className={`bar bar-${tone} ${className}`}>
      <i style={{ width: `calc((100% - 2px) * ${fraction(now, max)})` }} />
    </div>
  );
}
