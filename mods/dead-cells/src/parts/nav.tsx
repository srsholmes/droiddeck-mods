export const TABS = ["Run", "Map", "Doors"] as const;
export type Tab = (typeof TABS)[number];

export function Nav({ active, onChange }: { active: Tab; onChange: (tab: Tab) => void }) {
  return (
    <nav className="flex w-16 flex-none flex-col bg-gradient-to-r from-transparent to-[#06040c] to-40%">
      {TABS.map((tab) => (
        <button
          key={tab}
          type="button"
          aria-current={tab === active ? "page" : undefined}
          onClick={() => onChange(tab)}
          className={`outlined my-1 min-h-touch flex-1 text-lg ${tab === active ? "frame text-white" : "text-muted"}`}
        >
          {tab}
        </button>
      ))}
    </nav>
  );
}
