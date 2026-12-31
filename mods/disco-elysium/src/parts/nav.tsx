import type { Page } from "../settings.ts";

const tabs = [
  { page: "case", name: "Case" },
  { page: "skills", name: "Skills" },
  { page: "effects", name: "Effects" },
] as const;

/** `points`: skill points to spend, shown on the Skills tab. */
export function Nav({ page, points, onChange }: { page: Page; points: number | undefined; onChange(page: Page): void }) {
  return (
    <nav className="tabs">
      {tabs.map((t) => (
        <button key={t.page} type="button" aria-label={t.name} aria-pressed={page === t.page} onClick={() => onChange(t.page)} className="tab">
          {t.name}
          {t.page === "skills" && !!points && <span className="number ml-2 text-[18px] text-ink">+{points}</span>}
        </button>
      ))}
      <button type="button" aria-pressed={page === "setup"} aria-label="Setup" onClick={() => onChange("setup")} className="tab grid place-items-center">
        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
          <path d="M4 7h9M19 7h1M4 17h2M12 17h8" />
          <circle cx="16" cy="7" r="2.6" />
          <circle cx="9" cy="17" r="2.6" />
        </svg>
      </button>
    </nav>
  );
}
