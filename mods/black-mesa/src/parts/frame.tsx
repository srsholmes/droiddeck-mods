import type { LinkState } from "@mods/kit";
import type { ReactNode } from "react";
import { Stage } from "./stage.tsx";

export type TabKey = "suit" | "place" | "setup";
const TABS: [TabKey, string][] = [
  ["suit", "Suit"],
  ["place", "Place"],
  ["setup", "Setup"],
];

/** The painting, the screen itself, and the tabs. */
export function Frame(props: { chapter?: number; danger?: boolean; link: LinkState; tab: TabKey; onTab: (t: TabKey) => void; children: ReactNode }) {
  const { tab, link } = props;
  return (
    <Stage chapter={props.chapter} danger={props.danger} soft={tab !== "place"} link={link}>
      <div className="flex h-full flex-col">
        <main className={`flex min-h-0 flex-1 flex-col ${tab !== "suit" ? "" : link === "stale" ? "opacity-40" : ""}`}>{props.children}</main>
        <nav className="flex h-12 shrink-0 border-t border-[#ffbe50]/25 bg-gradient-to-b from-[#140f09]/70 to-[#050403]/95">
          {TABS.map(([key, label]) => {
            const on = key === tab;
            return (
              <button
                key={key}
                type="button"
                aria-current={on ? "page" : undefined}
                onClick={() => props.onTab(key)}
                className={`relative flex-1 text-[1.15rem] tracking-wide ${on ? "tab-on text-[#ffc545]" : "text-muted"}`}
              >
                {label}
              </button>
            );
          })}
        </nav>
      </div>
    </Stage>
  );
}
