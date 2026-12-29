import type { Glyph } from "../data/kinds.ts";

/** Our own drawings, 24 x 24, for when the game's pictures are not there (yet). [filled, light of its own] */
export const glyphs: Record<Glyph | "ori" | "setup" | "back" | "eye", { d: string; colour: string }> = {
  health: { d: "M12 21C6 16 3 12.500 3 8.500A4.500 4.500 0 0 1 12 6.500 4.500 4.500 0 0 1 21 8.500C21 12.500 18 16 12 21Z", colour: "#7ff0a8" },
  energy: { d: "M13.500 2 5 13.500H11L9.500 22 19 9.500H12.500Z", colour: "#7fd0ff" },
  shard: { d: "M12 2 18 8 15 22 8 20 6 9Z", colour: "#b79bff" },
  slot: { d: "M12 2A10 10 0 1 0 12 22 10 10 0 1 0 12 2ZM12 5A7 7 0 1 1 12 19 7 7 0 1 1 12 5ZM12 8.500 15.500 12 12 15.500 8.500 12Z", colour: "#cbb8ff" },
  ore: { d: "M8 4H16L21 11 16 20H8L3 11Z", colour: "#ffb84d" },
  seed: { d: "M12 2C18 8 19 13 17 17 15.500 20.500 13 22 12 22 11 22 8.500 20.500 7 17 5 13 6 8 12 2Z", colour: "#a8e36b" },
  key: { d: "M7 3H17V9L14.500 12 16 21H8L9.500 12 7 9Z", colour: "#9fe0ff" },
  light: { d: "M12 1 14.500 9.500 23 12 14.500 14.500 12 23 9.500 14.500 1 12 9.500 9.500Z", colour: "#fff3c4" },
  well: { d: "M3 16H21L18 20H6ZM12 2 14.500 9 12 14 9.500 9Z", colour: "#8fe6ff" },
  map: { d: "M3 5 9 3 15 5 21 3V19L15 21 9 19 3 21ZM8.300 5.500V17L9.700 17.500V6ZM14.300 7V18.500L15.700 18V6.500Z", colour: "#d8ecff" },
  wall: { d: "M8 2H16V6H8ZM10 8H14V16H10ZM8 18H16V22H8Z", colour: "#b9d3ee" },
  door: { d: "M5 22V9A7 7 0 0 1 19 9V22H15V10A3 3 0 0 0 9 10V22Z", colour: "#b9d3ee" },
  person: { d: "M4 4H20V16H13L8 21V16H4Z", colour: "#d8ecff" },
  quest: { d: "M12 2A10 10 0 1 0 12 22 10 10 0 1 0 12 2ZM10.500 6H13.500L13 14H11ZM10.500 16H13.500V18.500H10.500Z", colour: "#9fd8ff" },
  ori: {
    d: "M12 22C7 22 5 17.500 5 14 3 10 2 7 2 4 5 5 8 7 9 9 9 6 9.500 3 10.500 1 11.500 3 12 5 12 8 12 5 12.500 3 13.500 1 14.500 3 15 6 15 9 16 7 19 5 22 4 22 7 21 10 19 14 19 17.500 17 22 12 22Z",
    colour: "#f4fbff",
  },
  setup: {
    d: "M10.500 2H13.500L14 5 16.500 6 19 4.500 21 7 19.500 9.500 20 11H22V13.500L19.500 14.500 21 17 19 19.500 16.500 18 14 19 13.500 22H10.500L10 19 7.500 18 5 19.500 3 17 4.500 14.500 2 13.500V10.500L4.500 9.500 3 7 5 4.500 7.500 6 10 5ZM12 8.500A3.500 3.500 0 1 0 12 15.500 3.500 3.500 0 1 0 12 8.500Z",
    colour: "#9db4d0",
  },
  back: { d: "M15 3 17.500 5.500 11 12 17.500 18.500 15 21 6 12Z", colour: "#eef6ff" },
  eye: { d: "M1 12C5 5.500 19 5.500 23 12 19 18.500 5 18.500 1 12ZM12 8A4 4 0 1 0 12 16 4 4 0 1 0 12 8Z", colour: "#ffcf6b" },
};

export function Drawn({ glyph, mark, className = "" }: { glyph: keyof typeof glyphs; mark?: string | undefined; className?: string }) {
  const { d, colour } = glyphs[glyph];
  return (
    <svg data-icon={mark} viewBox="0 0 24 24" aria-hidden="true" className={`lit ${className}`}>
      <path d={d} fill={colour} fillRule="evenodd" />
    </svg>
  );
}
