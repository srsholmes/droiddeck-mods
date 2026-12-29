/** Liberty City in the rain, for when the game's own pictures are not there: rooftops, lit windows, wet ground. */
const ROOFS = [
  0, 118, 46, 118, 46, 86, 92, 86, 92, 140, 150, 140, 150, 60, 196, 60, 196, 104, 240, 104, 240, 30, 296, 30, 296, 96, 340, 96, 340, 66, 392, 66, 392, 128, 446,
  128, 446, 78, 500, 78, 500, 110, 538, 110,
];
const LIT = [
  58, 104, 70, 104, 58, 126, 160, 82, 178, 82, 160, 104, 178, 126, 252, 52, 270, 52, 270, 74, 252, 96, 282, 118, 352, 88, 370, 110, 460, 98, 478, 98, 460, 142,
];
export function NightSky() {
  const line = ROOFS.reduce((d, v, i) => d + (i % 2 ? ` ${v}` : `${i ? "L" : "M"}${v}`), "");
  return (
    <div className="absolute inset-0 bg-gradient-to-b from-[#1c3344] via-[#12202c] to-ground" aria-hidden data-clip>
      <svg viewBox="0 0 538 240" preserveAspectRatio="xMidYMin slice" className="h-3/5 w-full">
        <path d={`${line}V420H0Z`} fill="#0b151d" stroke="#05080c" strokeWidth="4" transform="translate(-30 26)" opacity=".8" />
        <path d={`${line}V420H0Z`} fill="#0f1c26" stroke="#05080c" strokeWidth="4" transform="translate(24 62)" />
        {LIT.map((x, i) => (i % 2 ? null : <rect key={`${x},${LIT[i + 1]}`} x={x + 24} y={LIT[i + 1]! + 62} width="7" height="10" fill="#d9952e" />))}
      </svg>
      <div className="rain absolute inset-0" />
    </div>
  );
}
