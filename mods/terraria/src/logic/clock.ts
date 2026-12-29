import type { World } from "../protocol.ts";

/** "19:42". Undefined without a watch, as in the game, unless the player asked for it always. */
export function clockText(world: World, always: boolean): string | undefined {
  if (world.minutes === undefined || (world.watch === 0 && !always)) return undefined;
  // A copper watch shows hours, silver half hours, gold minutes.
  const step = always || world.watch >= 3 ? 1 : world.watch === 2 ? 30 : 60;
  const m = Math.floor(world.minutes / step) * step;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

/** 0 at dusk's end to 1 in the middle of the night; how dark to paint. */
export function darkness(world: World | undefined): number {
  if (!world || world.day) return 0;
  if (world.minutes === undefined) return 0.7;
  // Night is 19:30 to 4:30 (Main.dayTime).
  const since = (world.minutes - 1170 + 1440) % 1440;
  const edge = Math.min(since, 540 - since);
  return Math.min(1, Math.max(0.35, edge / 90));
}
