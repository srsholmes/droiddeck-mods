import type { Place, Places } from "@mods/kit/react";

const WORDS: Record<Place, string> = { both: "Both", top: "Top", bottom: "Bottom" };

/**
 * "Where to show it" for the Setup screen: one row for each part, with a thumb-sized button for each choice.
 * Colours and fonts come from the mod: `button` gets whether it is the chosen one.
 */
export function PlacePicker<P extends string>({
  places,
  labels,
  label = "",
  button = (on) => (on ? "bg-accent text-ground" : "bg-panel text-muted"),
}: {
  places: Places<P>;
  labels: Readonly<Record<P, string>>;
  label?: string;
  button?: (on: boolean) => string;
}) {
  const now = places.usePlaces();
  return (
    <div className="flex flex-col gap-2">
      {places.names.map((part) => (
        <div key={part} role="group" aria-label={labels[part]} className="flex items-center gap-1">
          <span className={`min-w-0 flex-1 ${label}`}>{labels[part]}</span>
          {places.parts[part].map((place) => (
            <button
              key={place}
              type="button"
              aria-label={`${labels[part]}: ${WORDS[place]}`}
              aria-pressed={now[part] === place}
              onClick={() => places.move(part, place)}
              className={`min-h-touch min-w-touch shrink-0 rounded px-3 ${button(now[part] === place)}`}
            >
              {WORDS[place]}
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}
