import type { Player, Status } from "@mods/gta-de";

/** The one thing that can't wait, or nothing. Under 250 a vehicle burns and blows up seconds later. */
export function warning(player: Player | undefined, status: Status | undefined): string | undefined {
  const car = player?.vehicle?.health;
  if (car !== undefined && car > 0 && car < 250) return "Get out, it burns!";
  const { health, armour = 0, wanted = 0 } = status ?? {};
  if (health !== undefined && health > 0 && health < 25 && armour < 10 && wanted > 0) return "Nearly dead: hide";
  return undefined;
}
