import { useSize } from "@mods/ui";
import { useRef, type CSSProperties, type ReactNode } from "react";
import { Cover } from "../art/pictures.tsx";
import { GLOW } from "../data/areas.ts";
import { Bench, Cave, Fleur } from "./ornaments.tsx";

const STRIP = 116;

/** The cave behind every screen, lit in the area's colour, with the game's own painting of the area once it is there. */
export function Backdrop({ zone, strong = false, children }: { zone: string | undefined; strong?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const { width, height } = useSize(ref) ?? { width: 0, height: 0 };
  const glow = GLOW[zone ?? ""] ?? GLOW.CROSSROADS!;
  const picture = `area:${zone ?? "TOWN"}`;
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

export type TabKey = "map" | "charms" | "finds" | "setup";
const TABS: { key: TabKey; label: string }[] = [
  { key: "map", label: "Map" },
  { key: "charms", label: "Charms" },
  { key: "finds", label: "Found" },
  { key: "setup", label: "Setup" },
];

interface FrameProps {
  zone: string | undefined;
  strong: boolean;
  tab: TabKey;
  onTab: (key: TabKey) => void;
  /** Above the screen: what the player must see on every tab. */
  top?: ReactNode;
  children: ReactNode;
}

/** A screen in front of the cave, with the tabs below it. */
export function Frame({ zone, strong, tab, onTab, top, children }: FrameProps) {
  return (
    <Backdrop zone={zone} strong={strong}>
      <div className="flex h-full flex-col">
        {top}
        <main className="min-h-0 flex-1">{children}</main>
        <Nav active={tab} onChange={onTab} />
      </div>
    </Backdrop>
  );
}

function Nav({ active, onChange }: { active: TabKey; onChange: (key: TabKey) => void }) {
  return (
    <nav className="flex shrink-0 px-2 pb-1">
      {TABS.map((tab) => {
        const on = tab.key === active;
        return (
          <button
            key={tab.key}
            type="button"
            aria-current={on ? "page" : undefined}
            onClick={() => onChange(tab.key)}
            className={`flex h-12 min-w-touch flex-col items-center justify-center whitespace-nowrap font-display text-[17px] ${tab.key === "finds" ? "flex-[1.5]" : "flex-1"} ${on ? "text-ink" : "text-muted/80"}`}
          >
            {tab.label}
            <span className={on ? "" : "invisible"}>
              <Fleur className="w-20" />
            </span>
          </button>
        );
      })}
    </nav>
  );
}
