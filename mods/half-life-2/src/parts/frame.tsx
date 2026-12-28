import type { LinkState } from "@mods/kit";
import { SilenceNote } from "@mods/ui";
import type { ReactNode } from "react";
import { Stage } from "./stage.tsx";

export type TabKey = "suit" | "chapter" | "setup";
const TABS: [TabKey, string][] = [
  ["suit", "Suit"],
  ["chapter", "Chapter"],
  ["setup", "Setup"],
];

/** Painting, the screen itself, and the three tabs. */
export function Frame(props: {
  place: number;
  danger?: boolean;
  old?: boolean;
  link: LinkState;
  tab: TabKey;
  onTab: (t: TabKey) => void;
  children: ReactNode;
}) {
  return (
    <Stage place={props.place} danger={props.danger}>
      <div className="flex h-full flex-col gap-2 p-2">
        <SilenceNote link={props.link} className="glass px-3 py-1 text-center text-[0.95rem] text-danger" />
        <main className={`flex min-h-0 flex-1 flex-col gap-2 ${props.link === "stale" ? "opacity-40" : props.old ? "opacity-60" : ""}`}>{props.children}</main>
        <nav className="glass flex shrink-0">
          {TABS.map(([key, label]) => {
            const on = key === props.tab;
            return (
              <button
                key={key}
                type="button"
                aria-current={on ? "page" : undefined}
                onClick={() => props.onTab(key)}
                className={`relative h-12 ${key === "setup" ? "w-[6.5rem]" : "flex-1"} text-[1.15rem] ${on ? "text-accent glow" : "text-muted"}`}
              >
                {label}
                {on && <span className="absolute inset-x-3 bottom-0 h-[3px] rounded-full bg-accent shadow-[0_0_10px_rgb(255_176_0/0.9)]" />}
              </button>
            );
          })}
        </nav>
      </div>
    </Stage>
  );
}
