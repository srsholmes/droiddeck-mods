import { usePicture } from "../art/library.ts";
import { Lettering } from "./lettering.tsx";

export const COLOUR = { health: "#a92a20", hunger: "#d3a92c", sanity: "#cc7a1e" } as const;
export const LABEL = { health: "Health", hunger: "Hunger", sanity: "Sanity" } as const;

/** 1 when it is unknown, so nothing warns about it. */
export const share = (value: number | undefined, max: number | undefined) => (value === undefined || !max ? 1 : value / max);

interface Props {
  kind: keyof typeof COLOUR;
  value: number | undefined;
  max: number | undefined;
  /** The maximum without anything lost; the lost part is hatched. */
  full?: number;
  trend?: "up" | "down";
  note?: string;
  low?: boolean;
}

/** One of the game's round meters: it drains from the top. The number is under it, large. */
export function Badge({ kind, value, max, full, trend, note, low }: Props) {
  const ring = usePicture(kind, "ring");
  const fill = usePicture(kind, "fill");
  const icon = usePicture(kind, "icon");
  const whole = full ?? max;
  const level = value === undefined || !whole ? 0 : Math.min(1, Math.max(0, value / whole));
  const lost = whole && max !== undefined && max < whole ? 1 - max / whole : 0;
  return (
    <div className="flex min-w-0 flex-1 flex-col items-center" role="group" aria-label={LABEL[kind]}>
      <div className="relative h-[84px] w-[84px]" style={{ filter: low ? "drop-shadow(0 0 10px rgb(255 60 30))" : "drop-shadow(0 4px 6px rgb(0 0 0 / 0.75))" }}>
        <div className="absolute inset-[7px] rounded-full bg-[#1c140e]" />
        <div className="absolute inset-[7px]" style={{ clipPath: `inset(${(1 - level) * 100}% 0 0 0)` }}>
          {fill ? <img src={fill} alt="" className="h-full w-full" /> : <div className="h-full w-full rounded-full" style={{ background: COLOUR[kind] }} />}
        </div>
        {lost > 0 && (
          <div className="absolute inset-[7px]" style={{ clipPath: `inset(0 0 ${(1 - lost) * 100}% 0)` }}>
            <div className="h-full w-full rounded-full bg-[repeating-linear-gradient(135deg,#000_0_3px,#4a382a_3px_6px)]" />
          </div>
        )}
        <div className="absolute inset-[7px] rounded-full bg-[radial-gradient(60%_45%_at_38%_25%,rgb(255_240_200/0.35),transparent)] shadow-[inset_0_-6px_14px_rgb(0_0_0/0.55)]" />
        {icon && <img src={icon} alt="" className="absolute inset-0 m-auto h-[40px] w-[40px] object-contain" />}
        {ring ? (
          <img src={ring} alt="" className="absolute inset-0 h-full w-full" />
        ) : (
          <div className="absolute inset-0 rounded-full border-[7px] border-[#5a3d25]" />
        )}
      </div>
      <div className="plate relative -mt-2 flex w-full flex-1 flex-col items-center px-1 pb-1">
        <div className="flex items-center gap-[3px] pt-[5px]">
          <Lettering text={value === undefined ? "?" : String(value)} size={37} colour={low ? "#ff8a6a" : undefined} />
          {max !== undefined && <span className="text-[14px] text-muted">/{max}</span>}
          {trend && <Arrow down={trend === "down"} />}
        </div>
        <span className="-mt-1 whitespace-nowrap text-center text-[14px] leading-tight text-muted">{note ?? LABEL[kind]}</span>
      </div>
    </div>
  );
}

function Arrow({ down }: { down: boolean }) {
  return (
    <svg viewBox="0 0 16 16" className={`h-4 w-4 ${down ? "rotate-180" : ""}`} role="img" aria-label={down ? "going down" : "going up"}>
      <path d="M8 1 15 9H11V15H5V9H1Z" fill={down ? "#ff9b7a" : "#a8d67a"} stroke="#000" strokeWidth="1.4" />
    </svg>
  );
}
