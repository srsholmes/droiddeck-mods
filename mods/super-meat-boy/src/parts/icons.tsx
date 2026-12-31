/** Small signs drawn for this page. */
type Props = { className?: string };

export const Bandage = ({ className = "h-5 w-5" }: Props) => (
  <svg viewBox="0 0 24 24" className={className} data-icon aria-label="bandage" role="img">
    <g transform="rotate(-38 12 12)">
      <rect x="1" y="7" width="22" height="10" rx="5" fill="#5b3422" />
      <rect x="1.8" y="7.6" width="20.4" height="8.2" rx="4.1" fill="#e9b98d" />
      <rect x="1.8" y="7.6" width="20.4" height="3.2" rx="1.6" fill="#f8d9b6" />
      <rect x="8" y="7.6" width="8" height="8.2" fill="#fbeedd" />
      <path d="M10 10h.1M14 10h.1M12 11.8h.1M10 13.6h.1M14 13.6h.1" stroke="#b98562" strokeWidth="1.5" strokeLinecap="round" />
    </g>
  </svg>
);

/** A warp zone: found, or only known to be there (`hidden`, with Hints on). */
export const Warp = ({ className = "h-5 w-5", hidden = false }: Props & { hidden?: boolean }) => (
  <svg viewBox="0 0 24 24" className={className} data-icon aria-label={hidden ? "warp zone not found yet" : "warp zone found"} role="img">
    <circle cx="12" cy="12" r="11" fill="#1c1030" />
    {hidden ? (
      <circle cx="12" cy="12" r="9" fill="none" stroke="#d9c3ff" strokeWidth="2.4" strokeDasharray="4 3.1" />
    ) : (
      <>
        <circle cx="12" cy="12" r="9.6" fill="#7b45d6" />
        <path
          d="M12 12c0-2 3-2 3 .4 0 3.400-6.400 3.600-6.600-.6C8.200 6.600 18 5.800 18.600 12c.5 6.400-9 9-13 4.600"
          fill="none"
          stroke="#f1e6ff"
          strokeWidth="2.200"
          strokeLinecap="round"
        />
      </>
    )}
  </svg>
);

export const APlus = ({ className = "h-6 w-7" }: Props) => (
  <svg viewBox="0 0 28 24" className={className} data-icon aria-label="A+" role="img">
    <path
      d="M2 21 9.500 2.500h4.800L20 17.500M6 15h11M22 4.500v8.400M17.800 8.700h8.400"
      fill="none"
      stroke="#3a1c00"
      strokeWidth="7"
      strokeLinejoin="round"
      strokeLinecap="round"
    />
    <path
      d="M3.200 20.500 10.300 3.500h3L19.600 20.500M6.500 15h9.800"
      fill="none"
      stroke="url(#gold)"
      strokeWidth="3.800"
      strokeLinejoin="round"
      strokeLinecap="round"
    />
    <path d="M22.300 5v7.600M18.500 8.800h7.600" stroke="url(#gold)" strokeWidth="3.200" strokeLinecap="round" />
  </svg>
);

export const Lock = ({ className = "h-5 w-5" }: Props) => (
  <svg viewBox="0 0 24 24" className={className} data-icon aria-label="shut" role="img">
    <path d="M7 11V8a5 5 0 0 1 10 0v3" fill="none" stroke="currentColor" strokeWidth="3" />
    <rect x="4" y="10.500" width="16" height="11" rx="2.500" fill="currentColor" />
  </svg>
);

/** The paints that the drawings share. Once on the page. */
export const Paints = () => (
  <svg width="0" height="0" className="absolute" aria-hidden>
    <defs>
      <linearGradient id="gold" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#fff3b8" />
        <stop offset=".45" stopColor="#ffc93c" />
        <stop offset="1" stopColor="#d5780c" />
      </linearGradient>
      <linearGradient id="stone" x1="0" y1="0" x2=".25" y2="1">
        <stop offset="0" className="stone-lit" />
        <stop offset=".5" className="stone-mid" />
        <stop offset="1" className="stone-low" />
      </linearGradient>
      <radialGradient id="blood" cx=".38" cy=".25" r=".9">
        <stop offset="0" stopColor="#f0402c" />
        <stop offset=".5" stopColor="#b9140f" />
        <stop offset="1" stopColor="#6d0509" />
      </radialGradient>
    </defs>
  </svg>
);
