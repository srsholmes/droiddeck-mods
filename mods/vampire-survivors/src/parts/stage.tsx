import type { LinkState } from "@mods/kit";
import { SilenceNote } from "@mods/ui";
import type { ReactNode } from "react";

/**
 * The full panel: the painting at the back, light and shade over it, the screen in front. `face` shows the vampire large.
 * With `link` the screen is dimmed while the game says nothing.
 */
export function Stage({ face, link, children }: { face?: boolean; link?: LinkState; children: ReactNode }) {
  return (
    <main className="night relative h-full overflow-hidden">
      <div className="absolute inset-0 overflow-hidden" data-clip>
        <div className={`painting ${face ? "painting-face" : "painting-side"}`} />
      </div>
      <div className={face ? "veil-face" : "veil"} />
      <div className={`absolute inset-0 flex flex-col gap-1.5 p-2.5 ${link === "stale" ? "opacity-40" : ""}`}>{children}</div>
      {link && (
        <SilenceNote link={link} className="window absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap px-3 py-2 text-[24px]" />
      )}
    </main>
  );
}

const NAMES = { build: "Build", ahead: "Ahead", setup: "Setup" };
export type Tab = keyof typeof NAMES;

export function Tabs({ tabs, tab, onChange }: { tabs: Tab[]; tab: Tab; onChange: (tab: Tab) => void }) {
  return (
    <nav className="flex shrink-0 gap-2">
      {tabs.map((t) => (
        <button
          key={t}
          type="button"
          aria-current={t === tab ? "page" : undefined}
          onClick={() => onChange(t)}
          className={`window min-h-touch flex-1 font-display text-[19px] ${t === tab ? "window-red" : "text-muted"}`}
        >
          {NAMES[t]}
        </button>
      ))}
    </nav>
  );
}
