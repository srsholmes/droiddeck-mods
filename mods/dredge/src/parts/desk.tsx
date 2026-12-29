import type { ReactNode } from "react";
import { Picture, usePicture } from "../art/pictures.tsx";
import { useTopic } from "../companion.ts";
import { arc, daylight, hour, isDay } from "../logic/clock.ts";
import { dollars } from "../logic/hold.ts";
import type { Now } from "../protocol.ts";
import { Glyph } from "./glyphs.tsx";

/** The captain's desk. Its light is that of the hour in the game: grey day, low sun, an oil lamp at night. */
export function Desk({ children }: { children: ReactNode }) {
  const now = useTopic("now");
  const { light, low } = now ? daylight(now.time, now.dawn, now.dusk) : { light: 0, low: 0 };
  return (
    <main className="wood relative h-full overflow-hidden" data-clip>
      <div className="relative h-full">{children}</div>
      {/* The lamp stands at the top right. It darkens the corners and leaves the middle readable. */}
      <div
        className="pointer-events-none absolute inset-0 mix-blend-multiply transition-opacity duration-1000"
        style={{ opacity: 1 - light, background: "radial-gradient(ellipse 100% 112% at 52% 42%, #ffebc4 0%, #f8d59c 45%, #cf9a62 80%, #8a5c3c 100%)" }}
      />
      <div
        className="pointer-events-none absolute inset-0 mix-blend-multiply transition-opacity duration-1000"
        style={{ opacity: low * 0.8, background: "linear-gradient(105deg, #ffdca6 0%, #f7b87c 48%, #b8705a 100%)" }}
      />
      <div
        className="pointer-events-none absolute inset-0 transition-opacity duration-1000"
        style={{ opacity: light, background: "linear-gradient(112deg, rgb(235 246 255 / .16), transparent 46%, rgb(12 20 30 / .2))" }}
      />
    </main>
  );
}

const TABS = [
  ["chart", "Chart", "#86a07c"],
  ["hold", "Hold", "#bf8a52"],
  ["pursuits", "Pursuits", "#cf9d45"],
  ["fish", "Fish", "#94abb0"],
  ["setup", "Setup", "#ba614c"],
] as const satisfies readonly (readonly [string, string, string])[];
export type TabKey = (typeof TABS)[number][0];

/** Bookmarks down the left side; along the bottom when the screen stands upright. */
function Bookmarks({ tab, onTab }: { tab: TabKey; onTab: (tab: TabKey) => void }) {
  const ribbon = usePicture("ui:tab");
  return (
    <nav className="flex shrink-0 gap-[3px] py-1.5 landscape:w-[68px] landscape:flex-col portrait:order-last portrait:h-[70px] portrait:px-1.5 portrait:pb-1.5">
      {TABS.map(([key, name, colour]) => {
        const on = key === tab;
        return (
          <button
            key={key}
            type="button"
            aria-pressed={on}
            onClick={() => onTab(key)}
            className={`lies relative flex-1 transition-transform duration-150 ${on ? "z-10" : "landscape:-translate-x-1.5 portrait:translate-y-1"}`}
          >
            <span
              className={`absolute inset-0 rounded-r-[4px] bg-cover bg-right portrait:rounded-t-[4px] ${on ? "brightness-110" : "brightness-[.95]"}`}
              style={{
                backgroundColor: colour,
                backgroundImage: ribbon && `url("${ribbon}")`,
                backgroundBlendMode: "luminosity",
                boxShadow: "inset 0 1px 0 rgb(255 240 210 / .55), inset 0 -4px 8px rgb(40 20 8 / .4)",
              }}
            />
            <span className="relative flex h-full flex-col items-center justify-center text-[#1f130b] landscape:pl-1">
              <Emblem of={key} />
              <span className="text-[15px] font-semibold leading-none">{name}</span>
            </span>
          </button>
        );
      })}
    </nav>
  );
}

/** A small painted thing on each bookmark: the game's own map, the last fish caught, and three of ours. */
function Emblem({ of }: { of: TabKey }) {
  const last = useTopic("fish")?.list.at(-1)?.pic;
  const size = "h-9 w-[50px]";
  if (of === "hold")
    return (
      <svg viewBox="0 0 50 36" className={`${size} painted`}>
        <path d="M11 3h28v30H11z" fill="#8a5a30" stroke="#3a2111" strokeWidth="2.400" />
        <path d="M14 6h22v24H14z" fill="#d09a5e" />
        <path d="M14 14h22M14 22h22M21.500 6v24M29 6v24" stroke="#5d3819" strokeWidth="1.400" />
        <path d="M15 21q5-5 10-2l3-2v7l-3-2q-5 4-10-1z" fill="#4f6d74" stroke="#1e2c30" strokeWidth=".8" />
      </svg>
    );
  if (of === "pursuits")
    return (
      <svg viewBox="0 0 50 36" className={`${size} painted`}>
        <path d="M12 4l24-2 2 29-25 3z" fill="#ead9b4" stroke="#6b5031" strokeWidth="1.200" />
        <path d="M12 4l12-1 2 30-13 1z" fill="#d8c498" />
        <path d="M17 11l13-1M17 16l15-1M18 21l9-1" stroke="#5a4128" strokeWidth="1.800" strokeLinecap="round" />
        <circle cx="33" cy="26" r="6" fill="#9e2f22" />
        <path d="M29 24a5 5 0 0 1 7-2" stroke="#dd7a5e" strokeWidth="1.500" fill="none" />
      </svg>
    );
  if (of === "setup")
    return (
      <svg viewBox="0 0 50 36" className={`${size} painted`}>
        <path
          d="M25 3l3 1 .8 4 3 1.300 3.500-2.200 3 3-2.200 3.500 1.200 3 4.200.9v4l-4.200.9-1.200 3 2.200 3.500-3 3-3.500-2.200-3 1.300L28 33h-5l-.9-3.900-3-1.300-3.400 2.200-3-3 2.100-3.500-1.200-3-4-.9v-4l4-.9 1.200-3-2.100-3.500 3-3 3.400 2.200 3-1.300.9-4z"
          fill="#d6a653"
          stroke="#5a3a16"
          strokeWidth="1.300"
        />
        <circle cx="25.500" cy="18" r="5.500" fill="#4a2c18" stroke="#8a6028" strokeWidth="1.500" />
      </svg>
    );
  return (
    <Picture name={of === "chart" ? "ui:map" : last} className={`${size} painted ${of === "chart" ? "scale-[1.45]" : ""}`}>
      <Glyph name={of} className={size} />
    </Picture>
  );
}

export function Frame({ tab, onTab, strip, children }: { tab: TabKey; onTab: (tab: TabKey) => void; strip: boolean; children: ReactNode }) {
  const now = useTopic("now");
  return (
    <div className="flex h-full portrait:flex-col">
      <Bookmarks tab={tab} onTab={onTab} />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col pb-1.5 pr-1.5 landscape:pl-1 portrait:pl-1.5">
        {strip && now ? <Strip now={now} /> : <div className="h-1.5 shrink-0" />}
        <div className="relative min-h-0 flex-1">{children}</div>
      </div>
    </div>
  );
}

/** What is worth a glance on every page: the hour, the eye, the hull, the purse. */
function Strip({ now }: { now: Now }) {
  return (
    <header className="flex h-[48px] shrink-0 items-center justify-between gap-1.5 pb-1 pt-0.5 text-[#23160c]">
      <div className="brass flex h-[40px] shrink-0 items-center gap-1.5 rounded-[4px] pl-0.5 pr-2.5">
        <Sky now={now} />
        <p className="leading-none">
          <span className="block text-[21px] font-bold leading-[19px] tabular-nums">{hour(now.time, now.h12)}</span>
          <span className="block text-[14px] font-medium leading-[14px]">Day {now.day}</span>
        </p>
      </div>
      <Eye calm={now.calm} />
      <Hull hull={now.hull} damage={now.damage} />
      <div className="lies shrink-0">
        <p className="paper torn flex h-[40px] min-w-[92px] flex-col items-center justify-center px-2.5 leading-none">
          <span className="text-[19px] font-bold leading-[18px] tabular-nums">{dollars(now.money)}</span>
          {now.place && <span className="block max-w-[118px] truncate text-[14px] font-medium leading-[15px] portrait:hidden">{now.place}</span>}
        </p>
      </div>
    </header>
  );
}

/** Sun or moon on its way over the horizon, in a brass ring. */
function Sky({ now }: { now: Now }) {
  const day = isDay(now.time, now.dawn, now.dusk);
  const at = Math.PI * (1 - arc(now.time, now.dawn, now.dusk));
  const [x, y] = [25 + 15 * Math.cos(at), 27 - 15 * Math.sin(at)];
  const { low } = daylight(now.time, now.dawn, now.dusk);
  return (
    <svg data-icon viewBox="0 0 50 34" className="h-[35px] w-[50px] shrink-0">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={day ? "#6d98a5" : "#10182b"} />
          <stop offset="1" stopColor={low > 0.35 ? "#e0935a" : day ? "#c8d8ce" : "#2d4560"} />
        </linearGradient>
        <linearGradient id="ring" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f6dc9d" />
          <stop offset=".6" stopColor="#93682c" />
          <stop offset="1" stopColor="#d9ac5c" />
        </linearGradient>
        <clipPath id="dome">
          <path d="M3 27a22 23 0 0 1 44 0v4H3z" />
        </clipPath>
      </defs>
      <g clipPath="url(#dome)">
        <rect width="50" height="34" fill="url(#sky)" />
        {!day && [9, 19, 30, 40, 24].map((sx, i) => <circle key={sx} cx={sx} cy={[19, 10, 8, 17, 15][i]} r=".7" fill="#e9edf5" />)}
        <circle cx={x} cy={y} r="8" fill={day ? "#ffe3a0" : "#cfdcf0"} opacity=".28" />
        <circle cx={x} cy={y} r="4.6" fill={day ? "#ffe9b0" : "#e6ecf4"} />
        {!day && <circle cx={x + 2.1} cy={y - 1.2} r="3.9" fill="#1a2740" />}
        <path d="M0 27q6-2.4 12 0t12 0 12 0 14 0v8H0z" fill="#1d3a42" />
      </g>
      <path d="M3 31v-4a22 23 0 0 1 44 0v4z" fill="none" stroke="url(#ring)" strokeWidth="2.6" />
    </svg>
  );
}

/** The game's eye: wide open and still when calm; it reddens, and its iris shrinks and strays, as panic grows. */
function Eye({ calm }: { calm: number }) {
  const panic = 1 - calm;
  const white = usePicture("ui:eye");
  const pupil = usePicture("ui:pupil");
  const iris = `hsl(${30 - 30 * panic} ${35 + 55 * panic}% ${46 - 6 * panic}%)`;
  return (
    <svg
      data-icon
      role="img"
      aria-label="Panic"
      viewBox="0 0 64 42"
      className="h-[40px] w-[61px] shrink-0 portrait:w-[50px] drop-shadow-[0_2px_3px_rgb(8_4_2)]"
    >
      <defs>
        <clipPath id="lids">
          <path d="M2 21Q32-9 62 21Q32 51 2 21z" />
        </clipPath>
        <filter id="blood">
          <feColorMatrix values={`1 0 0 0 0 0 ${1 - panic * 0.45} 0 0 0 0 0 ${1 - panic * 0.5} 0 0 0 0 0 1 0`} />
        </filter>
      </defs>
      <g filter="url(#blood)">
        {white ? <image href={white} x="0" y="-11" width="64" height="64" /> : <path d="M2 21Q32-9 62 21Q32 51 2 21z" fill="#f1ece0" />}
      </g>
      <g clipPath="url(#lids)">
        <g stroke="#a32218" fill="none" strokeWidth="1" opacity={panic}>
          <path d="M4 21q7-5 12-2t7-2M60 20q-7 5-12 2t-6 2M9 27q7-1 10-4M55 14q-6 0-9 4" />
        </g>
        <g transform={`translate(${32 + 4 * panic} ${21 - 2 * panic})`}>
          <circle r="13" fill={iris} />
          {pupil && <image href={pupil} x="-13" y="-13" width="26" height="26" opacity=".45" style={{ mixBlendMode: "multiply" }} />}
          <circle r="13" fill="none" stroke="#1d120c" strokeWidth="1.4" />
          <circle r={7 - 4.4 * panic} fill="#120c0a" />
          <circle cx="-4" cy="-5" r="2.3" fill="#fff" opacity=".9" />
        </g>
      </g>
    </svg>
  );
}

/** One plank for each hit the boat can take; the broken ones are split. */
function Hull({ hull, damage }: { hull: number; damage: number }) {
  const width = 20;
  return (
    <svg
      data-icon
      role="img"
      aria-label={`Hull: ${damage} of ${hull} damaged`}
      viewBox={`0 0 ${hull * width} 40`}
      preserveAspectRatio="none"
      style={{ width: Math.min(hull * width, 104) }}
      className="h-[37px] min-w-0 shrink drop-shadow-[0_2px_2px_rgb(8_4_2)]"
    >
      <defs>
        <linearGradient id="plank">
          <stop offset="0" stopColor="#d49c5f" />
          <stop offset=".5" stopColor="#b67c43" />
          <stop offset="1" stopColor="#85532a" />
        </linearGradient>
      </defs>
      {Array.from({ length: hull }, (_, i) => (
        <g key={i} transform={`translate(${i * width + 1} 0)`} stroke="#2a180c" strokeWidth="1.200">
          {i < hull - damage ? (
            <>
              <path d="M1 2h16v36H1z" fill="url(#plank)" />
              <path d="M5 9v23M12 12v17" stroke="#6d421f" strokeWidth="1" opacity=".7" />
              <path d="M1.600 8h15M1.600 32h15" stroke="#4a2c14" />
              <circle cx="9" cy="5" r="1.300" fill="#2a180c" />
              <circle cx="9" cy="35" r="1.300" fill="#2a180c" />
            </>
          ) : (
            <g fill="#7b4a2b">
              <path d="M1 2h16v9l-3 5-2-5-3 7-3-6-3 3-2-4z" />
              <path d="M1 38h16v-8l-2-4-3 5-3-6-2 5-4-3-2 4z" />
              <path d="M1.600 5h15M1.600 35h15" stroke="#c2412f" strokeWidth="2" />
            </g>
          )}
        </g>
      ))}
    </svg>
  );
}

/** The name of a button that shows a picture: read out, and pressed by the fixtures. */
export const Said = ({ children }: { children: string }) => <span className="sr-only opacity-0">{children}</span>;

/** One calm message on a sheet of paper, with the game's map or our own compass above it. */
export function Quiet({ title, text }: { title: string; text: string }) {
  return (
    <section className="flex h-full items-center justify-center p-6">
      <div className="lies">
        <div className="paper torn flex w-[380px] max-w-full flex-col items-center px-10 pb-9 pt-7 text-center">
          <Picture name="ui:map" className="h-[84px] w-[120px]">
            <Glyph name="compass" className="h-[84px] w-[84px]" />
          </Picture>
          <h1 className="mt-2 font-display text-[31px] leading-[1.05]">{title}</h1>
          <p className="mt-2 text-[17px]">{text}</p>
        </div>
      </div>
    </section>
  );
}
