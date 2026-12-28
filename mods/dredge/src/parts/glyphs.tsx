import type { ReactNode } from "react";

/** Our own small drawings, in the colour of the text around them. */
const DRAWN = {
  chart: (
    <>
      <path d="M3 7l8-3 10 3 8-3v21l-8 3-10-3-8 3z" fill="none" />
      <path d="M11 4v21M21 7v21" fill="none" opacity=".6" />
      <path d="M14 13l4 4m0-4l-4 4" fill="none" />
    </>
  ),
  hold: (
    <>
      <path d="M4 9h24v18H4z" fill="none" />
      <path d="M4 15h24M4 21h24M10 9v18M22 9v18" fill="none" opacity=".75" />
      <path d="M9 9V5h14v4" fill="none" />
    </>
  ),
  pursuits: (
    <>
      <path d="M7 4h15l4 4v20H7z" fill="none" />
      <path d="M11 13l2 2 3-4M11 21l2 2 3-4M19 14h4M19 22h4" fill="none" />
    </>
  ),
  fish: (
    <>
      <path d="M3 16q8-9 18-3l7-5q-3 8 0 16l-7-5q-10 6-18-3z" fill="none" />
      <circle cx="9.5" cy="14.6" r="1.4" stroke="none" />
      <path d="M14.5 11.5q2 4.500 0 9" fill="none" />
    </>
  ),
  setup: (
    <>
      <circle cx="16" cy="16" r="4.500" fill="none" />
      <path
        d="M16 3v5M16 24v5M3 16h5M24 16h5M6.800 6.800l3.600 3.600M21.600 21.600l3.600 3.600M25.200 6.800l-3.600 3.600M10.400 21.600l-3.600 3.600"
        fill="none"
        strokeWidth="3.4"
      />
    </>
  ),
  compass: (
    <>
      <circle cx="16" cy="16" r="13" fill="none" />
      <path d="M16 5l3 11-3 11-3-11z" fill="none" />
      <path d="M16 5l3 11h-6z" />
    </>
  ),
  plus: <path d="M16 7v18M7 16h18" strokeWidth="3.6" />,
  minus: <path d="M7 16h18" strokeWidth="3.6" />,
  boat: (
    <>
      <path d="M4 19h24l-4 7H9z" />
      <path d="M12 19v-8h8v8M16 11V5" fill="none" />
    </>
  ),
  sun: (
    <>
      <circle cx="16" cy="16" r="5.500" />
      <path
        d="M16 4v4M16 24v4M4 16h4M24 16h4M7.500 7.500l2.800 2.800M21.700 21.700l2.800 2.800M24.500 7.500l-2.800 2.800M10.300 21.700l-2.800 2.800"
        fill="none"
      />
    </>
  ),
  moon: <path d="M20 5a11.500 11.500 0 1 0 7 17A10 10 0 0 1 20 5z" />,
  rod: <path d="M5 27L23 6q4-3 4 2v11q0 4-3 4t-3-3" fill="none" />,
  pot: <path d="M5 26V15q0-8 11-8t11 8v11zM5 18h22M11 8v18M21 8v18" fill="none" />,
  net: <path d="M4 7h24q-2 19-12 19T4 7zM10 7q0 10 5 18M22 7q0 10-5 18M6 14h20M9 20h14" fill="none" />,
  anchor: <path d="M16 11v17M10 15h12M6 20q2 8 10 8t10-8M16 11a3.500 3.500 0 1 0-.1 0z" fill="none" />,
  trophy: <path d="M10 5h12v8q0 6-6 6t-6-6zM16 19v5M11 27h10M10 7H5q0 7 6 7M22 7h5q0 7-6 7" fill="none" />,
  stale: (
    <>
      <circle cx="16" cy="16" r="10" fill="none" />
      <path d="M16 9v7l5 3" fill="none" />
    </>
  ),
  rotting: <path d="M8 27q-5-6 0-11t0-11M16 27q-5-6 0-11t0-11M24 27q-5-6 0-11t0-11" fill="none" strokeWidth="3" />,
  infected: <path d="M16 3l3 8 8-3-3 8 5 5-8 1-1 8-5-6-6 5 1-8-8-2 6-5-4-7 8 3z" />,
} satisfies Record<string, ReactNode>;

export type GlyphName = keyof typeof DRAWN;

export const Glyph = ({ name, className = "h-6 w-6", icon = false }: { name: GlyphName; className?: string; icon?: boolean }) => (
  <svg
    viewBox="0 0 32 32"
    aria-hidden
    data-icon={icon ? "" : undefined}
    fill="currentColor"
    stroke="currentColor"
    strokeWidth="2.200"
    strokeLinejoin="round"
    strokeLinecap="round"
    className={`shrink-0 ${className}`}
  >
    {DRAWN[name]}
  </svg>
);
