import { useEffect, useState } from "react";
import type { Field } from "../logic/markers.ts";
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

function readPlaces(): Map<number, string> {
  try {
    return new Map(JSON.parse(read(PLACES) ?? "[]") as [number, string][]);
  } catch {
    return new Map();
  }
}

/** Names of the places you have stood in while this page was open, by field number. They name the exits. */
export function usePlaces(field: Field | undefined, place: string | undefined, onField: boolean): ReadonlyMap<number, string> {
  const [places, setPlaces] = useState(readPlaces);
  const id = field?.rev === undefined ? undefined : field.id;
  useEffect(() => {
    if (id === undefined || !place || !onField) return;
    // the game sets the name a moment after the scene
    const timer = setTimeout(() => {
      setPlaces((old) => {
        if (old.get(id) === place) return old;
        const next = new Map(old).set(id, place);
        write(PLACES, JSON.stringify([...next]));
        return next;
      });
    }, 3000);
    return () => clearTimeout(timer);
  }, [id, place, onField]);
  return places;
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
