export type Page = "now" | "chapters" | "setup";
const PAGES: readonly [Page, string][] = [
  ["now", "Now"],
  ["chapters", "Chapters"],
  ["setup", "Setup"],
];

export function Nav({ page, onChange }: { page: Page; onChange: (page: Page) => void }) {
  return (
    <nav className="relative flex shrink-0 gap-1 px-2 pb-1">
      {PAGES.map(([key, word]) => (
        <button
          key={key}
          type="button"
          aria-current={page === key ? "page" : undefined}
          onClick={() => onChange(key)}
          className={`tab ${page === key ? "tab-on" : ""}`}
        >
          {word}
        </button>
      ))}
    </nav>
  );
}
