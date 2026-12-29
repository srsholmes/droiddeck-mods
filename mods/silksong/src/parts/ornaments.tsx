/** Drawn by us, in white ink. The game's own pictures go through art/pictures.tsx. */

export function Fleur({ className = "w-32" }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 160 14" className={`${className} text-accent`} fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round">
      <path d="M80 2l5 5-5 5-5-5z" fill="currentColor" stroke="none" />
      {[1, -1].map((s) => (
        <g key={s} transform={`translate(80 7) scale(${s} 1)`}>
          <path d="M10 0C20 -6 28 5 38 0S58 -4 76 0" />
          <path d="M24 -1c4 -6 11 -3 9 1s-7 1 -5 -1M44 0c4 6 11 3 9 -1s-7 -1 -5 1" />
          <circle cx="77" cy="0" r="1.4" fill="currentColor" stroke="none" />
        </g>
      ))}
    </svg>
  );
}

/** Something new: the stone of the fleur, lit. */
export function Diamond({ className = "" }: { className?: string }) {
  return <i data-over aria-hidden className={`block h-[9px] w-[9px] rotate-45 bg-ink shadow-[0_0_8px_2px_rgb(var(--accent))] ${className}`} />;
}

/** The sign of the pinned task. */
export function PinSign({ size = 16 }: { size?: number }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" width={size} height={size} className="shrink-0" strokeLinecap="round">
      <path d="M4 21L15 9" stroke="#d9c7b6" strokeWidth="2.500" />
      <circle cx="17" cy="7" r="4.500" fill="#d8524a" stroke="#1a0f0f" strokeWidth="1.200" />
    </svg>
  );
}

/** Rock hanging into the picture from above, standing up from below. */
export function Cave() {
  return (
    <>
      <svg aria-hidden viewBox="0 0 540 80" preserveAspectRatio="none" className="absolute inset-x-0 top-0 h-[17%] w-full" fill="rgb(8 3 4 / .82)">
        <path d="M0 0H540V34L531 52 524 28 515 40 508 20 494 30 488 64 481 26 470 18 452 24 446 44 440 16 418 12 402 22 396 38 390 14 352 8 330 16 324 34 318 10 280 6 246 12 240 26 234 10 200 14 190 20 184 48 177 18 160 14 146 26 139 58 132 24 118 20 104 36 98 72 90 30 78 24 66 40 60 28 46 34 38 66 30 32 18 40 10 60 0 44Z" />
      </svg>
      <svg aria-hidden viewBox="0 0 540 60" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-[13%] w-full" fill="rgb(8 3 4 / .8)">
        <path d="M0 60V22L14 34 24 12 34 36 60 40 74 26 86 44 130 48 146 38 160 50 240 54 330 52 348 42 362 50 420 44 436 28 448 42 474 38 486 14 498 34 516 26 528 8 540 24V60Z" />
      </svg>
    </>
  );
}

export function Mask({ size, state }: { size: number; state: "full" | "empty" | "blue" }) {
  const fill = state === "full" ? "#eef2fb" : state === "blue" ? "#7fd0ff" : "rgb(30 16 18 / .7)";
  return (
    <svg aria-hidden viewBox="0 0 20 26" style={{ height: size, width: size * 0.77 }}>
      <path d="M10 1c6 0 9 5 8.500 11S14 25 10 25 2 18 1.500 12 4 1 10 1z" fill={fill} stroke={state === "empty" ? "#a88a7c" : "#1a0f0f"} strokeWidth="1.200" />
      {state !== "empty" && <path d="M4 13c2-1 5 0 5 4-3 1-5-1-5-4zm12 0c-2-1-5 0-5 4 3 1 5-1 5-4z" fill="#1a0f0f" />}
    </svg>
  );
}

/** The spool, one thread for each piece of silk. */
export function Spool({ silk, most }: { silk: number; most: number }) {
  const step = 11;
  const w = most * step + 14;
  return (
    <svg aria-hidden viewBox={`0 0 ${w} 20`} style={{ width: w, maxWidth: "100%" }} strokeLinecap="round">
      <path d={`M7 10H${w - 7}`} stroke="#8a7468" strokeWidth="2" />
      {Array.from({ length: most }, (_, i) => (
        <path
          key={i}
          d={`M${11 + i * step} 16L${15 + i * step} 4`}
          stroke={i < silk ? "#fff8ee" : "#5c4a44"}
          strokeWidth={i < silk ? 4.5 : 1.8}
          style={i < silk ? { filter: "drop-shadow(0 0 3px rgb(255 240 220 / .8))" } : undefined}
        />
      ))}
      <path d={`M4 2v16M${w - 4} 2v16`} stroke="#d8c4b0" strokeWidth="4" />
    </svg>
  );
}

export function Rosary({ size }: { size: number }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" width={size} height={size}>
      <circle cx="12" cy="12" r="9" fill="#e8c9a0" stroke="#1a0f0f" strokeWidth="1.500" />
      <circle cx="12" cy="12" r="3" fill="#2a1616" />
      <path d="M6 9c1-2 3-3 5-3" fill="none" stroke="#fff8ea" strokeWidth="1.800" strokeLinecap="round" />
    </svg>
  );
}

export function Shard({ size }: { size: number }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" width={size} height={size} stroke="#1a0f0f" strokeWidth="1.200">
      <path d="M4 15L13 2l7 8-5 12z" fill="#b9c4cc" />
      <path d="M13 2l-1 12 8-4z" fill="#e4ecef" />
    </svg>
  );
}

/** A bench under a lamp: somewhere to wait. */
export function Bench() {
  return (
    <>
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(38% 62% at 78% 52%, rgb(235 176 150 / .7), rgb(var(--glow) / .4) 50%, transparent), radial-gradient(44% 9% at 74% 90%, rgb(255 222 200 / .5), transparent), linear-gradient(90deg, rgb(var(--ground) / .85), rgb(var(--ground) / .35) 45%, transparent 60%)",
        }}
      />
      <svg
        aria-hidden
        viewBox="0 0 240 280"
        className="absolute bottom-[5%] right-[1%] h-[78%] overflow-visible portrait:h-[50%]"
        fill="none"
        stroke="#1a0c0e"
        strokeWidth="5"
        strokeLinecap="round"
      >
        <defs>
          <radialGradient id="lamp">
            <stop stopColor="#fff6f2" stopOpacity=".85" />
            <stop offset="1" stopColor="#f8d4bc" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="144" cy="102" r="86" fill="url(#lamp)" stroke="none" />
        <path d="M196 270V84c0-34-46-40-52-10" />
        <path d="M184 270h24M196 200c-7 0-7-9 0-9s7 9 0 9M196 118c12-2 20-12 13-19-6-5-12 3-6 6" strokeWidth="3.500" />
        <path d="M130 78h28l6 9h-40z" fill="#1a0c0e" strokeWidth="2" />
        <path d="M129 88h30l-5 27h-20z" fill="#fff9f6" stroke="#1a0c0e" strokeWidth="3" style={{ filter: "drop-shadow(0 0 16px #ffeadf)" }} />
        <g strokeWidth="5">
          <path d="M34 226h132M42 226l-6 42M158 226l6 42M30 202c-10 0-9-13 0-12 8 1 8 14 8 36M170 202c10 0 9-13 0-12-8 1-8 14-8 36" />
          <path d="M42 204c16-28 38-34 58-34s42 6 58 34" />
        </g>
        <path d="M62 224v-32M81 224v-44M119 224v-44M138 224v-32M100 224v-20M100 204c-9-4-9-22 0-28 9 6 9 24 0 28" strokeWidth="3" />
        {[
          [60, 120, 1.6],
          [98, 60, 1.2],
          [176, 150, 1.8],
          [112, 146, 1.4],
          [214, 60, 1.3],
          [74, 32, 1.5],
          [156, 176, 1.2],
        ].map(([x, y, r]) => (
          <circle key={x} cx={x} cy={y} r={r} fill="#fff2ea" stroke="none" />
        ))}
      </svg>
    </>
  );
}
