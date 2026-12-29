const DAY = 24 * 60;

/** The hour as the player's own game writes it. */
export function hour(time: number, h12: boolean): string {
  const minutes = Math.round(time * DAY) % DAY;
  const h = Math.floor(minutes / 60);
  const mm = String(minutes % 60).padStart(2, "0");
  return h12 ? `${h % 12 || 12}:${mm} ${h < 12 ? "AM" : "PM"}` : `${String(h).padStart(2, "0")}:${mm}`;
}

export const isDay = (time: number, dawn: number, dusk: number) => time >= dawn && time < dusk;

/** Where the sun or the moon stands on its half circle: 0 rises, 1 sets. */
export function arc(time: number, dawn: number, dusk: number): number {
  if (isDay(time, dawn, dusk)) return (time - dawn) / (dusk - dawn);
  const night = 1 - dusk + dawn;
  return ((time - dusk + 1) % 1) / night;
}

/** How much daylight falls on the desk, 0 to 1, and how low and red the sun is. An hour and a half at each end of the day. */
export function daylight(time: number, dawn: number, dusk: number): { light: number; low: number } {
  const edge = 1.5 / 24;
  const inside = Math.min(time - dawn, dusk - time); // below 0 at night
  const light = Math.min(1, Math.max(0, inside / edge + 0.5));
  return { light, low: Math.max(0, 1 - Math.abs(inside) / edge) };
}
