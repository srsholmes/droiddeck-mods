export interface Tab<K extends string> {
  key: K;
  label: string;
}

/** Bottom navigation with thumb-sized targets. */
export function Tabs<K extends string>({ tabs, active, onChange }: { tabs: readonly Tab<K>[]; active: K; onChange: (key: K) => void }) {
  return (
    <nav className="flex gap-1">
      {tabs.map((tab) => (
        <button
          key={tab.key}
          type="button"
          aria-current={tab.key === active ? "page" : undefined}
          onClick={() => onChange(tab.key)}
          className={`min-h-touch min-w-touch flex-1 rounded px-2 font-display ${tab.key === active ? "bg-accent text-ground" : "bg-panel text-muted"}`}
        >
          {tab.label}
        </button>
      ))}
    </nav>
  );
}
