/** What makes large letters look sprayed: the paint is worn and its edges are rough. */
export const SprayFilter = () => (
  <svg aria-hidden width="0" height="0" className="absolute">
    <filter id="sprayed" x="-6%" y="-20%" width="112%" height="140%" colorInterpolationFilters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency=".4" numOctaves="2" seed="8" result="n" />
      <feDisplacementMap in="SourceGraphic" in2="n" scale="1.5" result="t" />
      <feColorMatrix in="n" values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 -7 0 0 6.3" result="pit" />
      <feComposite in="t" in2="pit" operator="in" />
    </filter>
  </svg>
);
