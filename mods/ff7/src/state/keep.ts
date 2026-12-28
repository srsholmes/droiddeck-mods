import { useEffect, useMemo, useState } from "react";
import type { Field } from "../logic/markers.ts";
import { parsePlaces, reached, visit, type Place } from "../logic/places.ts";
import type { Painting } from "../logic/painting.ts";

const PLACES = "ff7-places";
const LAST = "ff7-last-painting";

const read = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const write = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // full or blocked: the page works without it
  }
};

/**
 * Names of the places you have stood in, by field number. They name the exits. Kept for the next start; a new game or an
 * older save forgets the ones from later in the story.
 */
export function usePlaces(field: Field | undefined, party: { place?: string; moment: number } | undefined, onField: boolean): ReadonlyMap<number, string> {
  const [places, setPlaces] = useState(() => parsePlaces(read(PLACES)));
  const place = party?.place;
  const moment = party?.moment;
  useEffect(() => {
    if (moment !== undefined && onField) setPlaces((old) => keep(old, reached(old, moment)));
  }, [moment, onField]);
  const id = field?.rev === undefined ? undefined : field.id;
  useEffect(() => {
    if (id === undefined || !place || moment === undefined || !onField) return;
    // the game sets the name a moment after the scene
    const timer = setTimeout(() => {
      setPlaces((old) => keep(old, visit(old, { id, name: place, moment })));
    }, 3000);
    return () => clearTimeout(timer);
  }, [id, place, moment, onField]);
  // filtered here too, so a name from later never shows, not even for a moment
  return useMemo(() => new Map((moment === undefined ? [] : reached(places, moment)).map((p) => [p.id, p.name])), [places, moment]);
}

function keep(old: Place[], next: Place[]): Place[] {
  if (next !== old) write(PLACES, JSON.stringify(next));
  return next;
}

/** The last painting seen, for the waiting screen. */
export function useLastPainting(painting: Painting | undefined): string | undefined {
  const [kept] = useState(() => read(LAST) ?? undefined);
  useEffect(() => {
    if (!painting) return;
    const timer = setTimeout(() => {
      const canvas = document.createElement("canvas");
      canvas.width = painting.width;
      canvas.height = painting.height;
      canvas.getContext("2d")!.putImageData(new ImageData(painting.pixels, painting.width, painting.height), 0, 0);
      write(LAST, canvas.toDataURL("image/jpeg", 0.8));
    }, 5000);
    return () => clearTimeout(timer);
  }, [painting]);
  return kept;
}
