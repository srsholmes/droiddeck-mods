/** A place you have stood in. */
export interface Place {
  /** Field number. */
  id: number;
  name: string;
  /** Story progress when you were first there. */
  moment: number;
}

/** The game writes "2F,Store" to save room; we have it. */
export const placeName = (place: string) => place.replace(/,(?=\S)/g, ", ");

/** What was kept from the last start. Anything else, such as the list of version 0.1.0, counts as nothing. */
export function parsePlaces(text: string | null): Place[] {
  try {
    const list: unknown = JSON.parse(text ?? "[]");
    if (!Array.isArray(list)) return [];
    return list
      .filter((p) => typeof p?.id === "number" && typeof p.name === "string" && typeof p.moment === "number")
      .map((p) => ({ id: p.id, name: placeName(p.name), moment: p.moment }));
  } catch {
    return [];
  }
}

/** Without the places from later in the story: going back means a new game or an older save. The same list when none are. */
export function reached(places: Place[], moment: number): Place[] {
  return places.some((p) => p.moment > moment) ? places.filter((p) => p.moment <= moment) : places;
}

/** With this place in it. The same list when it was there already. */
export function visit(places: Place[], now: Place): Place[] {
  const before = places.find((p) => p.id === now.id);
  if (before?.name === now.name) return places;
  return [...places.filter((p) => p !== before), { ...now, moment: Math.min(now.moment, before?.moment ?? now.moment) }];
}
