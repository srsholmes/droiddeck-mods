import type { Topic } from "../protocol.ts";

const SKY = {
  dawn: ["#f7a07a", "#8c3b56"],
  morning: ["#ffd98a", "#d9793f"],
  afternoon: ["#ffcf6b", "#cf5f35"],
  dusk: ["#d8574a", "#4d1c44"],
  night: ["#3b2f6b", "#120a26"],
} as const;

/** The day as a ring that fills, with the sun or the moon in it. */
export function DayDial({ time, phase, size }: { time: number; phase: Topic<"cult">["phase"]; size: number }) {
  const [top, low] = SKY[phase];
  const around = 2 * Math.PI * 27;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label={`${Math.round(time * 100)}% of the day`} className="inked shrink-0" data-icon>
      <defs>
        <linearGradient id={`sky-${phase}`} x2="0" y2="1">
          <stop stopColor={top} />
          <stop offset="1" stopColor={low} />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="31" fill="#14050b" />
      <circle cx="32" cy="32" r="27" fill="none" stroke="#5a2632" strokeWidth="5" />
      <circle
        cx="32"
        cy="32"
        r="27"
        fill="none"
        stroke="#f5b25c"
        strokeWidth="5"
        strokeLinecap="round"
        strokeDasharray={`${around * time} 999`}
        transform="rotate(-90 32 32)"
      />
      <circle cx="32" cy="32" r="21" fill={`url(#sky-${phase})`} stroke="#14050b" strokeWidth="2.500" />
      {phase === "night" ? (
        <g fill="#fff0cf">
          <path d="M37 19a13 13 0 1 0 7 21A15 15 0 0 1 37 19Z" stroke="#14050b" strokeWidth="2" />
          <circle cx="41" cy="25" r="1.500" />
          <circle cx="45" cy="32" r="1.200" />
        </g>
      ) : (
        <g transform={`translate(0 ${phase === "dawn" || phase === "dusk" ? 7 : 0})`}>
          <path
            d="M32 17v5M32 42v5M17 32h5M42 32h5M21.500 21.500l3.500 3.500M39 39l3.500 3.500M42.500 21.500 39 25M25 39l-3.500 3.500"
            stroke="#fff0cf"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <circle cx="32" cy="32" r="8" fill="#fff0cf" stroke="#14050b" strokeWidth="2" />
        </g>
      )}
      {(phase === "dawn" || phase === "dusk") && <path d="M12.500 41c6-4 11-3 16-1s15 3 23 0A21 21 0 0 1 12.500 41Z" fill="#1d0912" />}
    </svg>
  );
}
