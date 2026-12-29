import { useSize } from "@mods/ui";
import { useRef, type ReactNode } from "react";
import { Canvas } from "../art/pictures.tsx";
import { useTopic } from "../companion.ts";
import { warning } from "../logic/warnings.ts";
import { night, painted } from "./paint.ts";

export type TabKey = "log" | "sky" | "ship" | "setup";
export const OXYGEN = "#7FF0EE";
export const FUEL = "#F0B55C";
export const HEALTH = "#F3EBDD";

/** The painted night behind everything. */
export function Backdrop({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const { width, height } = useSize(box) ?? { width: 0, height: 0 };
  return (
    <div ref={box} className="relative h-full">
      <Canvas
        w={width}
        h={height}
        className="absolute inset-0"
        draw={(g, w, h) =>
          g.drawImage(
            painted(`night ${w} ${h}`, w * 2, h * 2, (p) => {
              p.scale(2, 2);
              night(p, w, h);
            }),
            0,
            0,
            w,
            h,
          )
        }
      />
      <div className="relative h-full">{children}</div>
    </div>
  );
}

/** A tank as an arc, like the gauges in the helmet. */
export function Arc({ value, color, size = 24, width = 4 }: { value: number | undefined; color: string; size?: number; width?: number }) {
  const r = size / 2 - width / 2 - 0.5;
  const length = r * Math.PI * 1.25;
  const path = (part: number) => ({ strokeDasharray: `${length * part} 999` });
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden className="shrink-0">
      <g fill="none" stroke={color} strokeWidth={width} transform={`rotate(157 ${size / 2} ${size / 2})`}>
        <circle cx={size / 2} cy={size / 2} r={r} opacity={0.25} style={path(1)} />
        {!!value && <circle cx={size / 2} cy={size / 2} r={r} style={path(value)} />}
      </g>
    </svg>
  );
}

function Tank({ name, value, color, short }: { name: string; value: number | undefined; color: string; short: boolean }) {
  if (value === undefined) return null;
  return (
    <span className="flex items-center gap-1.5" style={{ color }} role="meter" aria-label={name} aria-valuenow={Math.round(value * 100)}>
      <Arc value={value} color={color} />
      <span className={short ? "max-[480px]:hidden" : ""}>{name}</span>
    </span>
  );
}

/** What keeps you alive, always there while playing. */
function Strip() {
  const suit = useTopic("suit");
  const ship = useTopic("ship");
  const alarm = warning(suit, ship);
  return (
    <header className="shade-text flex h-9 shrink-0 items-center gap-3 overflow-hidden whitespace-nowrap px-3 text-[16px]" data-clip>
      {suit ? (
        <>
          <Tank name="Oxygen" value={suit.oxygen} color={OXYGEN} short={!!alarm} />
          <Tank name="Fuel" value={suit.fuel} color={FUEL} short={!!alarm} />
          <Tank name="Health" value={suit.health} color={HEALTH} short={!!alarm} />
          {!suit.wearing && !alarm && <span className="text-muted">Suit off</span>}
        </>
      ) : (
        <span className="text-muted">Suit not read yet</span>
      )}
      {alarm && (
        <span className={`ml-auto flex items-center gap-1.5 font-bold text-accent ${alarm.urgent ? "alarm" : ""}`}>
          <svg width="18" height="16" viewBox="0 0 18 16" aria-hidden>
            <path d="M9 0 18 16H0Z" fill="currentColor" />
            <path d="M9 5v6M9 12.5v2" stroke="#141726" strokeWidth="2" />
          </svg>
          {alarm.text}
        </span>
      )}
    </header>
  );
}

const ICONS: Record<TabKey, ReactNode> = {
  log: <path d="M1 3h9v8H1zM12 12h8v7h-8zM10 7h5v5M5 11v5h7" />,
  sky: (
    <>
      <circle cx="10.500" cy="11" r="5.500" />
      <path d="M5.500 13.500C-2 18 2 19 9 15.500S22 5 19.500 4c-1.200-.500-3 .500-4.500 1.500" />
    </>
  ),
  ship: <path d="M10.500 1C7 4 6.500 8 7 14h7c.5-6 0-10-3.500-13ZM7 10l-4 5v4l4-3M14 10l4 5v4l-4-3M9 17v3M12 17v3M10.500 6.500v2" />,
  setup: <path d="M4 11h.01M10.500 11h.01M17 11h.01" strokeWidth="4" />,
};
const TABS: [TabKey, string][] = [
  ["log", "Log"],
  ["sky", "Planets"],
  ["ship", "Ship"],
  ["setup", "Setup"],
];

interface FrameProps {
  /** Playing: what keeps the player alive is on top. */
  strip: boolean;
  tab: TabKey;
  onTab: (tab: TabKey) => void;
  children: ReactNode;
}

/** A screen between the strip and the tabs. */
export function Frame({ strip, tab, onTab, children }: FrameProps) {
  return (
    <div className="flex h-full flex-col">
      {strip && <Strip />}
      <main className="min-h-0 flex-1">{children}</main>
      <Nav active={tab} playing={strip} onChange={onTab} />
    </div>
  );
}

function Nav({ active, playing, onChange }: { active: TabKey; playing: boolean; onChange: (tab: TabKey) => void }) {
  const damaged = (useTopic("ship")?.damaged.length ?? 0) > 0 && playing; // the title screen still has the last ship
  return (
    <nav className="flex h-[50px] shrink-0 bg-[rgb(8_10_20/0.72)]">
      {TABS.map(([key, name]) => (
        <button
          key={key}
          type="button"
          aria-current={key === active ? "page" : undefined}
          onClick={() => onChange(key)}
          className={`flex min-w-touch flex-1 items-center justify-center gap-2 font-display text-[21px] ${key === active ? "ember text-[#ffc48a]" : ""}`}
        >
          <svg
            width="22"
            height="22"
            viewBox="0 0 21 21"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.700"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
          >
            {ICONS[key]}
          </svg>
          {name}
          {key === "ship" && damaged && key !== active && <i className="-ml-1 h-2.5 w-2.5 rounded-full bg-accent shadow-[0_0_8px_rgb(255_145_51)]" />}
        </button>
      ))}
    </nav>
  );
}

/** One calm message in the middle: waiting, title screen, nothing to show. */
export function Quiet({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  return (
    <section className="shade-text grid h-full place-content-center justify-items-center gap-2 px-8 text-center">
      <Campfire />
      <h1 className="font-display text-[34px] leading-tight">{title}</h1>
      <p className="max-w-[26rem] text-[17px] [overflow-wrap:anywhere]">{text}</p>
      {children}
    </section>
  );
}

function Campfire() {
  return (
    <svg width="150" height="92" viewBox="0 0 150 92" aria-hidden>
      <defs>
        <radialGradient id="glow" cx=".5" cy=".72" r=".5">
          <stop offset="0" stopColor="#ff9d4a" stopOpacity=".75" />
          <stop offset="1" stopColor="#f77f35" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="75" cy="62" rx="75" ry="46" fill="url(#glow)" />
      <path d="M75 12C80 28 97 36 95 56 94 70 86 76 75 76S56 70 55 57C54 44 64 40 64 28c5 4 6 8 6 13 5-8 7-17 5-29Z" fill="#f2682a" />
      <path d="M77 36c2 9 11 14 10 25-1 8-6 13-12 13s-12-4-12-12c0-7 6-9 6-16 3 2 4 4 4 7 3-5 5-10 4-17Z" fill="#fdb13b" />
      <path d="M76 54c1 5 5 7 5 12 0 4-3 7-6 7s-6-2-6-6c0-5 5-6 7-13Z" fill="#ffe9a0" />
      <path d="M46 80 100 70M50 70l54 11" stroke="#5a3324" strokeWidth="7" strokeLinecap="round" />
      <path d="M47 79 98 69.500" stroke="#a45a30" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
