import { useSize } from "@mods/ui";
import { useRef, type CSSProperties, type ReactNode } from "react";
import { Cover } from "../art/pictures.tsx";
import { GLOW } from "../data/areas.ts";
import type { TabKey } from "../logic/tabs.ts";
import { Bench, Cave, Diamond, Fleur } from "./ornaments.tsx";

const STRIP = 116;

/** The cave behind every screen, lit in the area's colour, with the game's own painting of the area once it is there. */
export function Backdrop({ zone, strong = false, children }: { zone: string | undefined; strong?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const { width, height } = useSize(ref) ?? { width: 0, height: 0 };
  const glow = GLOW[zone ?? ""] ?? GLOW.MOSS_CAVE!;
  const picture = `area:${zone ?? ""}`;
  const light = strong ? 0.5 : 0.36;
  return (
    <div ref={ref} className="relative isolate h-full" style={{ "--glow": glow } as CSSProperties}>
      <div aria-hidden className="absolute inset-0 -z-10 bg-ground">
        <div
          className="absolute inset-0"
          style={{
            background: `radial-gradient(90% 60% at 50% 22%, rgb(var(--glow) / ${light}), transparent), radial-gradient(60% 50% at 82% 60%, rgb(var(--glow) / .22), transparent), radial-gradient(50% 40% at 10% 70%, rgb(var(--glow) / .16), transparent)`,
          }}
        />
        {/* The game's paintings are wide strips: soft and large behind everything, sharp along the top. */}
        <Cover name={picture} w={width} h={height} style={{ opacity: strong ? 0.8 : 0.22 }} />
        {!strong && (
          <div className="absolute inset-x-0 top-0" style={{ height: STRIP }}>
            <Cover name={picture} w={width} h={STRIP} style={{ opacity: 0.85, WebkitMaskImage: "linear-gradient(#000 45%, transparent)" }} />
          </div>
        )}
        <Cave />
        {strong && <Bench />}
      </div>
      {children}
    </div>
  );
}

/** A calm full-panel message, with room for a painting behind it. */
export function Quiet({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  return (
    <section className="flex h-full flex-col items-start justify-center gap-3 p-8 portrait:justify-start portrait:pt-20">
      <h1 className="max-w-[15ch] font-display text-4xl leading-tight">{title}</h1>
      <Fleur className="w-44" />
      <p className="max-w-[30ch] text-xl text-muted [overflow-wrap:anywhere]">{text}</p>
      {children}
    </section>
  );
}

/** Each has its column from the start, with room for one more, so none ever moves. */
const COLUMNS: { key: TabKey; label: string }[] = [
  { key: "map", label: "Map" },
  { key: "crest", label: "Crest" },
  { key: "tasks", label: "Tasks" },
];
const ROOM_FOR = 4;

interface FrameProps {
  zone: string | undefined;
  strong: boolean;
  tab: TabKey;
  tabs: readonly TabKey[];
  /** Tabs with something new in them. */
  fresh: ReadonlySet<string>;
  onTab: (key: TabKey) => void;
  /** Above the screen: what the player must see on every tab. */
  top?: ReactNode;
  children: ReactNode;
}

/** A screen in front of the cave, with the tabs below it. */
export function Frame({ zone, strong, tab, tabs, fresh, onTab, top, children }: FrameProps) {
  return (
    <Backdrop zone={zone} strong={strong}>
      <div className="flex h-full flex-col">
        {top}
        <main className="min-h-0 flex-1">{children}</main>
        <Nav active={tab} tabs={tabs} fresh={fresh} onChange={onTab} />
      </div>
    </Backdrop>
  );
}

function Nav({ active, tabs, fresh, onChange }: Pick<FrameProps, "tabs" | "fresh"> & { active: TabKey; onChange: (key: TabKey) => void }) {
  const gear = active === "setup";
  return (
    <nav className="grid shrink-0 px-2 pb-1" style={{ gridTemplateColumns: `repeat(${ROOM_FOR}, 1fr) 48px` }}>
      {COLUMNS.map(({ key, label }, i) => {
        if (!tabs.includes(key)) return null;
        const on = key === active;
        const dot = fresh.has(key);
        return (
          <button
            key={key}
            type="button"
            aria-current={on ? "page" : undefined}
            aria-label={dot ? `${label}, something new` : undefined}
            onClick={() => onChange(key)}
            style={{ gridColumn: i + 1 }}
            className={`tab-in flex h-12 min-w-0 flex-col items-center justify-center whitespace-nowrap font-display text-[17px] ${on ? "text-ink" : "text-muted/80"}`}
          >
            <span className="relative">
              {label}
              {dot && <Diamond className="absolute -right-3.5 top-0.5" />}
            </span>
            <span className={on ? "" : "invisible"}>
              <Fleur className="w-20" />
            </span>
          </button>
        );
      })}
      <button
        type="button"
        aria-label="Setup"
        aria-current={gear ? "page" : undefined}
        onClick={() => onChange("setup")}
        style={{ gridColumn: ROOM_FOR + 1 }}
        className={`flex h-12 flex-col items-center justify-center ${gear ? "text-ink" : "text-muted/80"}`}
      >
        <Gear />
        <span className={gear ? "" : "invisible"}>
          <Fleur className="w-9" />
        </span>
      </button>
    </nav>
  );
}

function Gear() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.600">
      <circle cx="12" cy="12" r="3" />
      <circle cx="12" cy="12" r="6.500" />
      {[0, 45, 90, 135, 180, 225, 270, 315].map((turn) => (
        <path key={turn} d="M10.500 5.500L11 2.200h2l.5 3.300" transform={`rotate(${turn} 12 12)`} />
      ))}
    </svg>
  );
}
