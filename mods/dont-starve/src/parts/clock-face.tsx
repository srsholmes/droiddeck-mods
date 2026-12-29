import { usePicture } from "../art/library.ts";
import { segments } from "../logic/clock.ts";
import type { Time } from "../protocol.ts";
import { Lettering } from "./lettering.tsx";

/** The game's day clock: 16 parts, the hand, and the day in the middle. */
export function ClockFace({ time }: { time: Time }) {
  const rim = usePicture("hud", "clock_rim");
  const hand = usePicture("hud", "clock_hand");
  const parts = segments(time);
  return (
    <div className="relative aspect-square w-full" style={{ filter: "drop-shadow(0 6px 10px rgb(0 0 0 / 0.75))" }}>
      <svg viewBox="-50 -50 100 100" className="absolute inset-[5%] h-[90%] w-[90%]" aria-hidden>
        <circle r="50" fill="#1c140e" />
        {parts?.map((phase, i) => (
          <path
            key={i}
            d={wedge(i)}
            fill={`var(--${phase})`}
            stroke="rgb(0 0 0 / 0.35)"
            strokeWidth="0.6"
            style={{ filter: i % 2 ? "brightness(0.78)" : undefined }}
          />
        ))}
        <circle r="50" fill="url(#shade)" />
        <defs>
          <radialGradient id="shade" cx="0.4" cy="0.3">
            <stop offset="0" stopColor="#fff" stopOpacity="0.18" />
            <stop offset="0.6" stopColor="#000" stopOpacity="0" />
            <stop offset="1" stopColor="#000" stopOpacity="0.55" />
          </radialGradient>
        </defs>
        {!hand && time.at !== undefined && <path d="M-2.5 6 0-40 2.5 6Z" fill="#17100b" stroke="#c9ad7c" transform={`rotate(${time.at * 360})`} />}
      </svg>
      {rim ? (
        <img src={rim} alt="" className="absolute inset-0 h-full w-full scale-[1.12]" />
      ) : (
        <div className="absolute inset-0 rounded-full border-[8px] border-[#5a3d25]" />
      )}
      {hand && time.at !== undefined && (
        <img src={hand} alt="" className="absolute inset-0 h-full w-full" style={{ transform: `rotate(${time.at * 360}deg)` }} />
      )}
      <div className="absolute inset-x-0 bottom-[16%] flex justify-center">
        <Lettering text={`Day ${time.day ?? "?"}`} size={38} />
      </div>
    </div>
  );
}

function wedge(i: number): string {
  const point = (n: number) => `${(50 * Math.sin((n / 16) * 2 * Math.PI)).toFixed(3)} ${(-50 * Math.cos((n / 16) * 2 * Math.PI)).toFixed(3)}`;
  return `M0 0L${point(i)}A50 50 0 0 1 ${point(i + 1)}Z`;
}
