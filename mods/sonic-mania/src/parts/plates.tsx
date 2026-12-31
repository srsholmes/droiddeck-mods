import type { ReactNode } from "react";

const SHAPES = {
  setup: "M12 2h6l1 4 3 1 4-2 3 5-3 3v3l3 3-3 5-4-2-3 2-1 4h-6l-1-4-3-2-4 2-3-5 3-3v-3L1 10l3-5 4 2 3-1zM15 10a5 5 0 1 0 0 10 5 5 0 0 0 0-10z",
  nearer: "M12 4h6v8h8v6h-8v8h-6v-8H4v-6h8z",
  farther: "M4 12h22v6H4z",
  whole: "M2 6h26v7H2zM5 9v1h20V9zM2 17h26v7H2zM5 20v1h20v-1z",
};

/** A button with a picture, 52 x 48. `label` is what it is called. */
export const PlateButton = ({ shape, label, onClick }: { shape: keyof typeof SHAPES; label: string; onClick: () => void }) => (
  <button type="button" aria-label={label} onClick={onClick} className="plate grid h-12 w-[52px] place-items-center">
    <svg data-icon width="30" height="30" viewBox="0 0 30 30" fill="currentColor" fillRule="evenodd" aria-hidden>
      <path d={SHAPES[shape]} />
    </svg>
  </button>
);

/** A white button with a word on it. */
export const WordButton = ({ children, onClick }: { children: ReactNode; onClick: () => void }) => (
  <button type="button" onClick={onClick} className="plate plate-white h-12 shrink-0 whitespace-nowrap px-5 text-[19px]">
    {children}
  </button>
);

/** On or off, with its name; `text` says what it shows. */
export const Switch = ({ name, text, on, onChange }: { name: string; text?: string; on: boolean; onChange: (on: boolean) => void }) => (
  <button
    type="button"
    role="switch"
    aria-checked={on}
    aria-label={name}
    onClick={() => onChange(!on)}
    className="flex min-h-12 w-full items-center justify-between gap-3 py-1 text-left"
  >
    <span className="min-w-0">
      <span className="block whitespace-nowrap text-[20px] leading-6">{name}</span>
      {text && <span className="block text-[15px] leading-[18px] text-muted">{text}</span>}
    </span>
    <span className={`switch ${on ? "switch-on" : ""}`}>
      <i />
    </span>
  </button>
);

/** The title card's blue with its four stripes at the right, behind a page of words. */
export const Card = ({ children }: { children: ReactNode }) => (
  <div className="card relative h-full overflow-hidden">
    <div className="pointer-events-none absolute inset-0 overflow-hidden" data-clip aria-hidden>
      {["--orange", "--red", "--white", "--teal"].map((c, i) => (
        <i
          key={c}
          className="absolute -inset-y-5"
          style={{ left: `calc(73% + ${46 * i}px)`, width: i < 3 ? 46 : 300, background: `var(${c})`, transform: "skewX(-20deg)" }}
        />
      ))}
    </div>
    <div className="relative h-full">{children}</div>
  </div>
);
