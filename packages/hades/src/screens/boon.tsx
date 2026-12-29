import { BoonIcon } from "../parts/pictures.tsx";
import { useRunView } from "./context.ts";

/** A boon by id, with the rarity it is held in, or the one its kind always has. */
export function Boon({ id, size, className }: { id: string; size: number; className?: string }) {
  const { build } = useRunView();
  const trait = build.rules.traits[id];
  const held = build.run.traits.find((t) => t.id === id);
  const rarity = trait?.kind === "duo" ? "Duo" : trait?.kind === "legendary" ? "Legendary" : (held?.rarity ?? "Common");
  return <BoonIcon icon={trait?.icon ?? held?.icon} god={build.godsOf(id)[0]} name={build.name(id)} rarity={rarity} size={size} className={className} />;
}
