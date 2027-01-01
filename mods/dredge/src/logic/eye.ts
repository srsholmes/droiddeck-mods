export interface Look {
  /** How far the lids are apart, 0 to 1. */
  open: number;
  white: [number, number, number];
  iris: string;
  /** The size of the iris and its slit, in 64ths of the eye's width. */
  size: number;
  slit: [number, number];
}

const SHUT: Look = { open: 0, white: [0.83, 0.77, 0.69], iris: "#307580", size: 0, slit: [0, 0] };

const MAD: Look = { open: 1, white: [0.93, 0.7, 0.69], iris: "#c8002e", size: 14.6, slit: [2.3, 8.1] };

// The numbers of the game's own five eyes (its animations Sanity100 to Sanity000) and the calm at which it changes from one to the next.
const LOOKS: [number, Look][] = [
  [0.9, SHUT],
  [0.75, { open: 0.61, white: [0.83, 0.77, 0.69], iris: "#307580", size: 18.7, slit: [4.1, 10.2] }],
  [0.5, { open: 0.8, white: [0.89, 0.82, 0.73], iris: "#4b5e40", size: 16.5, slit: [3, 9.6] }],
  [0.25, { open: 1, white: [1, 0.79, 0.75], iris: "#a64800", size: 16, slit: [2.2, 7.8] }],
];

/** How the game's eye looks at this calm: it goes in steps, shut while all is well. */
export const look = (calm: number): Look => LOOKS.find(([from]) => calm >= from)?.[1] ?? MAD;
