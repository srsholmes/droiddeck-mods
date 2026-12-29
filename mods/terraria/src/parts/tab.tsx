import { Pic } from "../art/pictures.tsx";

/** One button of the row below. Not `wide`: only its picture shows, the name is for screen readers. */
export function Tab({ label, pic, on, onClick, wide = false }: { label: string; pic: string; on: boolean; onClick: () => void; wide?: boolean }) {
  return (
    <button
      type="button"
      aria-current={on ? "page" : undefined}
      onClick={onClick}
      className={`panel ${on ? "gold" : ""} flex min-w-[56px] items-center justify-center gap-2 font-display text-[20px] ${wide ? "flex-1" : ""}`}
    >
      <Pic name={pic} size={28}>
        {!wide && (
          <svg viewBox="0 0 24 24" className="h-6 w-6 fill-current">
            <circle cx="5" cy="12" r="2.2" />
            <circle cx="12" cy="12" r="2.2" />
            <circle cx="19" cy="12" r="2.2" />
          </svg>
        )}
      </Pic>
      {wide ? (
        label
      ) : (
        <span className="sr-only" data-clip>
          {label}
        </span>
      )}
    </button>
  );
}
