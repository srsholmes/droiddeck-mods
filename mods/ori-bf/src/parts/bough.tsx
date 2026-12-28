import { memo } from "react";
import { boughAt, leaves } from "../logic/scribble.ts";

const [WIDE, HIGH, STEP] = [460, 66, 46];
const line = Array.from({ length: 47 }, (_, i) => `${i ? "L" : "M"}${i * 10} ${boughAt(i * 10, STEP, HIGH / 2).toFixed(1)}`).join("");

/** The branch that carries ten skills. Its leaves glow as far as Ori has learned. */
export const Bough = memo(function Bough({ seed, learned }: { seed: number; learned: number }) {
  const lit = learned * STEP;
  return (
    <svg viewBox={`0 0 ${WIDE} ${HIGH}`} preserveAspectRatio="none" aria-hidden="true" className="bough">
      <path d={line} fill="none" stroke="#060a16" strokeWidth="6" strokeLinecap="round" />
      <path d={line} fill="none" stroke="var(--lane-deep)" strokeWidth="2.5" />
      <path d={line} fill="none" stroke="var(--lane)" strokeWidth="3" strokeDasharray={`${lit * 1.09} 9999`} />
      {leaves(seed, WIDE, (x) => boughAt(x, STEP, HIGH / 2)).map(({ x, y, turn, size }, i) => (
        <path
          key={i}
          d={`M0 ${-size}Q${size * 0.75} 0 0 ${size}Q${-size * 0.75} 0 0 ${-size}`}
          transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${turn.toFixed(0)})`}
          fill={x < lit ? "var(--lane)" : "var(--lane-deep)"}
          opacity={x < lit ? 0.75 : 0.45}
        />
      ))}
    </svg>
  );
});
