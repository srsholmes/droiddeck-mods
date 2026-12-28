import type { ReactNode } from "react";

/** The full panel: the painting at the back, light and shade over it, the screen in front. `face` shows the vampire large. */
export function Stage({ face, children }: { face?: boolean; children: ReactNode }) {
  return (
    <main className="night relative h-full overflow-hidden" data-clip>
      <div className={`painting ${face ? "painting-face" : "painting-side"}`} />
      <div className={face ? "veil-face" : "veil"} />
      <div className="absolute inset-0 flex flex-col gap-1.5 p-2.5">{children}</div>
    </main>
  );
}

export type Tab = "build" | "ahead";

export function Tabs({ tab, onChange }: { tab: Tab; onChange: (tab: Tab) => void }) {
  return (
    <nav className="flex shrink-0 gap-2">
      {(["build", "ahead"] as const).map((t) => (
        <button
          key={t}
          type="button"
          aria-current={t === tab ? "page" : undefined}
          onClick={() => onChange(t)}
          className={`window min-h-touch flex-1 font-display text-[19px] ${t === tab ? "window-red" : "text-muted"}`}
        >
          {t === "build" ? "Build" : "Ahead"}
        </button>
      ))}
    </nav>
  );
}
