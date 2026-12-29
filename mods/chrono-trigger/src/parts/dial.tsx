import { usePicture } from "./art.tsx";

/** The clock face, lit from behind what stands on it. Drawn plainly until the game's own is there. */
export function Dial({ className = "" }: { className?: string }) {
  const p = usePicture("dial");
  return (
    <div data-clip className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className={`absolute ${className}`}>
        <div className="dial-light absolute inset-0" />
        {p ? (
          <img src={p.src} alt="" draggable={false} className="dial-face absolute inset-0 h-full w-full" />
        ) : (
          <svg viewBox="0 0 470 500" className="dial-face absolute inset-0 h-full w-full" fill="none" stroke="#ecd6a0" strokeWidth="4">
            {[178, 160, 84].map((r) => (
              <circle key={r} cx="235" cy="264" r={r} />
            ))}
            {Array.from({ length: 12 }, (_, i) => (
              <path key={i} d="M235 86v34" transform={`rotate(${i * 30} 235 264)`} strokeWidth={i % 3 ? 4 : 10} />
            ))}
            <path d="M235 264H70M235 264v150" strokeWidth="9" />
          </svg>
        )}
      </div>
    </div>
  );
}
