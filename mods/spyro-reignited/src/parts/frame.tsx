import type { ReactNode } from "react";

export const TABS = [
  { key: "level", label: "Level" },
  { key: "book", label: "Guidebook" },
  { key: "setup", label: "Setup" },
] as const;
export type Tab = (typeof TABS)[number]["key"];

/** The stones along the lower edge, with the three ways in. */
export function Sill({ tab, onTab }: { tab: Tab; onTab: (tab: Tab) => void }) {
  return (
    <nav className="sill relative z-10 flex shrink-0 gap-2 px-2 pb-1.5 pt-2">
      {TABS.map(({ key, label }) => (
        <button
          key={key}
          type="button"
          aria-pressed={tab === key}
          onClick={() => onTab(key)}
          className={`${tab === key ? "slab slab-lit text-[#3a1408]" : "slab"} h-[50px] text-[20px] ${key === "setup" ? "w-[100px]" : "flex-1"}`}
        >
          {label}
        </button>
      ))}
    </nav>
  );
}

/** A plank with a name on it. */
export function Plank({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`slab flex h-[48px] items-center ${className}`}>{children}</div>;
}

/** Everything that is only said in words: the heap of gems in the dark, and what to do. */
export function Message({ title, text }: { title: string; text: string }) {
  return (
    <main className="grid h-full place-items-center p-4">
      <div className="frame flex max-w-[460px] flex-col items-center px-6 pb-5 pt-3 text-center">
        <span data-icon aria-hidden className="art art-heap art-dark h-[84px] w-[224px]" />
        <h1 className="mt-1 font-display text-[34px] leading-9 text-cream">{title}</h1>
        <p className="mt-2 text-[19px] leading-6 text-soft">{text}</p>
      </div>
    </main>
  );
}
