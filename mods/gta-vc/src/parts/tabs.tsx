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
