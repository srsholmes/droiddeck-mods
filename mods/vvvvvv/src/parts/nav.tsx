export const PAGES = ["map", "crew", "stats", "setup"] as const;
export type Page = (typeof PAGES)[number];
const LABEL: Record<Page, string> = { map: "Map", crew: "Crew", stats: "Stats", setup: "Setup" };

/** The tabs at the bottom, written as the game writes its own: the open one in brackets. */
export const Nav = ({ page, onChange }: { page: Page; onChange: (page: Page) => void }) => (
  <nav className="tabs" aria-label="Pages">
    {PAGES.map((p) => (
      <button key={p} type="button" aria-label={LABEL[p]} aria-current={p === page ? "page" : undefined} onClick={() => onChange(p)} className="tab">
        <span aria-hidden>{p === page ? `[${LABEL[p].toUpperCase()}]` : LABEL[p].toUpperCase()}</span>
      </button>
    ))}
  </nav>
);
