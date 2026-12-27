/** Our own drawing, for before the first real painting: a walled city at night with a green glow under it. */
export function Night() {
  return (
    <svg viewBox="0 0 540 405" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 h-full w-full" aria-hidden>
      <defs>
        <linearGradient id="night-sky" x2="0" y2="1">
          <stop offset="0" stopColor="#070a1e" />
          <stop offset="0.55" stopColor="#14284f" />
          <stop offset="1" stopColor="#1f7f70" />
        </linearGradient>
        <radialGradient id="night-glow" cx="0.5" cy="1" r="0.75">
          <stop offset="0" stopColor="#a6ffd2" stopOpacity="0.75" />
          <stop offset="0.4" stopColor="#2fd39a" stopOpacity="0.3" />
          <stop offset="1" stopColor="#2fd39a" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="540" height="405" fill="url(#night-sky)" />
      {STARS.map(([x, y, r]) => (
        <circle key={x} cx={x} cy={y} r={r} fill="#cfe6ff" opacity="0.55" />
      ))}
      <path d={FAR} fill="#16345a" />
      <rect y="150" width="540" height="255" fill="url(#night-glow)" />
      <path d={NEAR} fill="#081326" />
      {WINDOWS.map(([x, y], i) => (
        <rect key={i} x={x} y={y} width="2.4" height="3.6" fill={i % 4 ? "#ffd98a" : "#8dffd0"} opacity="0.8" />
      ))}
      <path d="M0 405V372Q270 340 540 372V405Z" fill="#040a16" />
    </svg>
  );
}

/** The same "random" numbers every time. */
function dice(seed: number) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** Roofs higher towards the middle, with a mast on some. */
function roofs(seed: number, base: number, rise: number, step: number): [number, number, number][] {
  const roll = dice(seed);
  const out: [number, number, number][] = [];
  for (let x = -10; x < 550; ) {
    const w = step * (0.6 + roll());
    const middle = Math.max(0, 1 - Math.abs(x + w / 2 - 270) / 250);
    out.push([x, base - rise * middle * middle - roll() * 34, w]);
    x += w;
  }
  return out;
}

const outline = (r: [number, number, number][]) =>
  `M-10 405${r.map(([x, y, w], i) => `V${y.toFixed(0)}${i % 3 ? "" : `H${(x + w / 2).toFixed(0)}v-16h1.6v16`}H${(x + w).toFixed(0)}`).join("")}V405Z`;

const near = roofs(77, 352, 95, 30);
const FAR = outline(roofs(5, 292, 150, 22));
const NEAR = outline(near);
const WINDOWS = (() => {
  const roll = dice(9);
  return near.flatMap(([x, y, w]) => Array.from({ length: 5 }, () => [x + 4 + roll() * (w - 10), y + 8 + roll() * (360 - y)] as const));
})();
const STARS = (() => {
  const roll = dice(31);
  return Array.from({ length: 34 }, () => [roll() * 540, roll() * 170, 0.5 + roll() * 0.8] as const);
})();
