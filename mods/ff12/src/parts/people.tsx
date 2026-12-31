import type { Names } from "../art/battle.ts";
import { PEOPLE } from "../data/words.ts";

/** The game's own name; the six are known without the files, too. */
export const nameOf = (id: number, names: Names | undefined): string => names?.people.get(id) ?? PEOPLE[id] ?? "Guest";

/** Whose page it is: a row of names, the open one lit. */
export function PeopleTabs({
  ids,
  open,
  names,
  onOpen,
  note,
}: {
  ids: readonly number[];
  open: number | undefined;
  names: Names | undefined;
  onOpen: (id: number) => void;
  note?: (id: number) => string | undefined;
}) {
  return (
    <div className="flex gap-1.5">
      {ids.map((id) => (
        <button
          key={id}
          type="button"
          aria-label={PEOPLE[id] ?? "Guest"}
          aria-pressed={id === open}
          onClick={() => onOpen(id)}
          className={`plate press min-h-touch min-w-0 flex-1 text-[17px] leading-[17px] portrait:text-[15px] ${id === open ? "plate-lit" : "text-ink"}`}
        >
          <span className="block truncate">{nameOf(id, names)}</span>
          {note?.(id) && <span className={`block text-[15px] leading-[15px] portrait:text-[13px] ${id === open ? "" : "text-good"}`}>{note(id)}</span>}
        </button>
      ))}
    </div>
  );
}
/** Those who have a page, in the order the game lists them. */
export const inOrder = (ids: readonly number[]): number[] => ids.filter((id) => id < PEOPLE.length).sort((a, b) => a - b);
