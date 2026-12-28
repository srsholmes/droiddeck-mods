import { Picture } from "@mods/gta-de/react";
import type { ReactNode } from "react";

export const TABS = { map: "Map", tommy: "Tommy", left: "Left", setup: "Setup" } as const;
export type TabKey = keyof typeof TABS;

/** The index tabs of a street atlas, under the right thumb. */
export function Index({ active, onChange }: { active: TabKey; onChange: (key: TabKey) => void }) {
  return (
    <nav className="flex w-[50px] shrink-0 flex-col gap-1 bg-[#177786] py-1" aria-label="Pages">
      {(Object.keys(TABS) as TabKey[]).map((key) => (
        <button
          key={key}
          type="button"
          aria-current={key === active ? "page" : undefined}
          onClick={() => onChange(key)}
          className={`flex flex-1 items-center justify-center rounded-r-2xl border-[3px] border-l-0 border-ink text-[21px] font-bold ${
            key === active
              ? "bg-[linear-gradient(90deg,#ff9fcf,rgb(var(--accent)))] text-white"
              : "bg-[linear-gradient(90deg,rgb(var(--ground)),rgb(var(--panel)))]"
          }`}
        >
          <span className={`[writing-mode:vertical-rl] ${key === active ? "edged" : ""}`}>{TABS[key]}</span>
        </button>
      ))}
    </nav>
  );
}

/** One of the game's paintings as the whole background; an evening sky of our own until it is there. */
export function Backdrop({ name, at = "center", children }: { name?: string; at?: string; children?: ReactNode }) {
  return (
    <div className="absolute inset-0 overflow-hidden" data-clip>
      {name ? <Picture name={name} fit="cover" at={at} className="absolute inset-0 h-full w-full" instead={<Evening />} /> : <Evening />}
      {children}
    </div>
  );
}

const LEAVES = [-172, -148, -122, -92, -60, -34, -8];
function Palm({ x, y, size, lean }: { x: number; y: number; size: number; lean: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`} fill="#3a1238">
      <path d={`M-5 0Q${lean / 2 - 4} 160 ${lean} 330h22Q${lean / 2 + 12} 160 7 0z`} />
      {LEAVES.map((a) => (
        <path key={a} transform={`rotate(${a})`} d="M0 0Q50 -34 128 14Q104 6 92 16Q84 2 70 12Q62 -2 48 10Q38 -4 26 8Q16 -2 0 0z" />
      ))}
    </g>
  );
}
/** Vice City at sundown, drawn by us. */
export function Evening() {
  return (
    <svg viewBox="0 0 538 405" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 h-full w-full" aria-hidden>
      <defs>
        <linearGradient id="sky" x2="0" y2="1">
          <stop stopColor="#4fa9bd" />
          <stop offset=".34" stopColor="#f3a6b0" />
          <stop offset=".72" stopColor="#ffc58a" />
          <stop offset="1" stopColor="#ffe9b4" />
        </linearGradient>
        <linearGradient id="sea" x2="0" y2="1">
          <stop stopColor="#5cc3c0" />
          <stop offset="1" stopColor="#1d7f92" />
        </linearGradient>
        <radialGradient id="glow">
          <stop stopColor="#fff6cc" />
          <stop offset="1" stopColor="#ffd98a" stopOpacity="0" />
        </radialGradient>
      </defs>
      <path fill="url(#sky)" d="M0 0h538v262H0z" />
      <path
        fill="#fff"
        opacity=".35"
        d="M0 82q90-18 190-6t170-14q-90 30-190 28T0 100zM538 40q-90-14-160 4 80 16 160 6zM250 140q90-16 180-4t108-4q-80 24-160 20t-128-12z"
      />
      <circle cx="205" cy="222" r="120" fill="url(#glow)" />
      <circle cx="205" cy="222" r="48" fill="#fff3bf" />
      <g fill="#8c3f63">
        <path d="M322 262v-74h30v-16h8v-20h4v20h10v90zM380 262V160h14v-16h30v118zM430 262v-60h40v60zM474 262V128h12v-14h10V96h4v18h12v14h14v134zM532 262v-86h6v86z" />
        <path
          fill="#ffdf94"
          d="M330 200h5v6h-5zM344 214h5v6h-5zM388 176h6v7h-6zM404 196h6v7h-6zM410 170h6v7h-6zM440 214h6v6h-6zM456 230h6v6h-6zM484 148h6v7h-6zM498 172h6v7h-6zM508 144h6v7h-6zM486 206h6v7h-6zM334 236h5v6h-5zM394 226h6v7h-6zM512 220h6v7h-6z"
        />
      </g>
      <path fill="url(#sea)" d="M0 260h538v100H0z" />
      <path
        stroke="#fff0bd"
        strokeWidth="3"
        strokeLinecap="round"
        opacity=".8"
        d="M160 268h92M178 276h70M150 285h64M196 294h76M170 303h50M206 312h60M180 322h44M40 286h40M330 282h60M420 300h70M300 316h40"
      />
      <path fill="#fff" opacity=".7" d="M0 330q130-22 280 6t258-14v12q-120 34-262 10T0 342z" />
      <path fill="#ffdfa6" d="M0 336q130-20 280 8t258-14v75H0z" />
      <path fill="#eeb27c" d="M0 372q160-26 300-6t238-10v49H0z" />
      <Palm x={62} y={132} size={0.95} lean={-22} />
      <Palm x={486} y={214} size={0.66} lean={18} />
    </svg>
  );
}

/** A hidden package washed up on the beach. */
export function Parcel({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 210 170" className={className} aria-hidden>
      <defs>
        <linearGradient id="front" x2="0" y2="1">
          <stop stopColor="#e9b274" />
          <stop offset="1" stopColor="#b9743f" />
        </linearGradient>
      </defs>
      <ellipse cx="108" cy="154" rx="98" ry="13" fill="#20122266" />
      <g stroke="#201222" strokeWidth="4" strokeLinejoin="round">
        <path fill="#ffdca2" d="M12 58l42-34h146l-44 34z" />
        <path fill="#7b4428" d="M156 58l44-34v86l-44 40z" />
        <path fill="url(#front)" d="M12 58h144v92H12z" />
      </g>
      <g fill="none" stroke="#fff0c9" strokeWidth="6">
        <path d="M14 104h140l44-38M78 60v88M78 58l46-33" />
      </g>
      <path d="M96 72l44-4 3 30-44 4z" fill="#f65cb2" stroke="#201222" strokeWidth="3" />
      <path d="M108 95a10 10 0 0 1 21-2z" fill="#fff0c9" />
      <path d="M103 84l5 3M117 75v6M131 81l-5 4" stroke="#fff0c9" strokeWidth="3" />
    </svg>
  );
}

const HEART = "M12 21S2.5 14.5 2.5 8.300A5 5 0 0 1 12 6.200a5 5 0 0 1 9.5 2.100C21.5 14.5 12 21 12 21z";
const SHIELD = "M12 2l8.5 3v6.5c0 5-3.5 8.5-8.5 10.5-5-2-8.5-5.5-8.5-10.5V5z";
/** Health or armour as a sign and its number, readable over any picture. */
export function Vital({ kind, value, low, className = "" }: { kind: "health" | "armour"; value: number; low?: boolean; className?: string }) {
  return (
    <span className={`flex items-center gap-1.5 ${className}`} aria-label={`${kind} ${value}`}>
      <svg viewBox="0 0 24 24" className="h-[1.15em] w-[1.15em] overflow-visible" aria-hidden>
        <path
          d={kind === "health" ? HEART : SHIELD}
          fill={kind === "health" ? "#ff7fb4" : "#7cc8ff"}
          stroke="rgb(var(--ink))"
          strokeWidth={2.6}
          strokeLinejoin="round"
        />
      </svg>
      <span className={`edged ${low ? "text-[#ff8f86]" : "text-white"}`}>{value}</span>
    </span>
  );
}
