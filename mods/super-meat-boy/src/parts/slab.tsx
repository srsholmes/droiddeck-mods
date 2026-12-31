/** Four cuts of stone, so that a wall of them does not look stamped. */
const CUTS = [
  "M4 7 17 3 48 4 68 2 77 8 78 40 76 66 60 70 28 69 8 71 3 58 2 26Z",
  "M3 4 30 5 52 2 75 5 78 24 77 58 72 70 44 69 20 71 4 67 2 44Z",
  "M7 3 36 4 62 3 76 7 77 34 79 62 68 71 40 70 12 69 3 64 4 34Z",
  "M2 9 12 3 44 3 74 4 78 14 76 46 78 68 50 71 24 69 5 70 3 40Z",
];
/** Blood over the top edge, running down. */
const SPILLS = [
  "M3 8 17 3 48 4 68 2 77 8 77 20C74 25 72 24 71 19 69 15 65 17 64 24 63 35 58 35 57 25 56 17 49 17 47 22 45 30 42 48 38 47 34 46 36 30 33 23 30 17 25 20 24 27 22 33 18 32 17 25 16 18 11 19 9 25 7 29 3 28 3 21Z",
  "M3 4 30 5 52 2 75 5 77 22C76 34 70 35 69 24 68 17 62 17 60 21 58 27 54 26 53 21 51 16 44 17 43 24 42 34 37 34 36 24 34 17 28 16 26 23 24 40 22 54 17 53 13 52 16 34 13 25 11 19 4 22 3 17Z",
  "M7 3 36 4 62 3 76 7 77 26C76 32 71 31 70 25 69 19 63 18 61 26 59 44 58 52 53 51 49 50 52 34 49 24 47 17 41 18 39 22 37 28 33 27 32 22 30 16 23 17 21 26 20 36 15 35 14 26 13 20 6 21 5 26Z",
  "M2 9 12 3 44 3 74 4 78 14 77 30C75 38 70 36 69 27 68 19 61 18 59 23 57 29 53 28 52 22 50 16 42 16 40 25 39 36 34 37 32 27 31 19 25 19 23 23 20 28 17 27 15 21 12 17 8 20 7 30 6 38 2 36 3 26Z",
];

/** A slab of the chapter's own ground. Blood on it: beaten. */
export function Slab({ seed, blood, dim }: { seed: number; blood: boolean; dim: boolean }) {
  const cut = seed % CUTS.length;
  return (
    <svg viewBox="0 0 80 74" preserveAspectRatio="none" aria-hidden className={`slab absolute inset-0 h-full w-full ${dim ? "opacity-55" : ""}`}>
      <path d={CUTS[cut]} fill="#000" opacity=".5" transform="translate(1.500 3)" />
      <path d={CUTS[cut]} fill="url(#stone)" />
      <path d={CUTS[cut]} fill="none" stroke="#0009" strokeWidth="1.500" />
      <path d="M6 9 18 5.500 47 6.500 74 6" fill="none" className="stone-edge" strokeWidth="2.500" strokeLinecap="round" />
      <path d="M14 58 24 50 30 53M52 60l9-5 6 3M58 34l7-4" fill="none" stroke="#0005" strokeWidth="1.800" strokeLinecap="round" />
      {blood && (
        <>
          <path d={SPILLS[cut]} fill="#0006" transform="translate(1 2.500)" />
          <path d={SPILLS[cut]} fill="url(#blood)" />
          <path d="M9 9 19 6.500 40 7.500 58 6" fill="none" stroke="#ff9a7c" strokeWidth="2.200" strokeLinecap="round" opacity=".8" />
        </>
      )}
    </svg>
  );
}
