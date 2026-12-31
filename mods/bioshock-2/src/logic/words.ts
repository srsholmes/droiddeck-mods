/** The game's names for what a key does, where they are no words. The others are taken apart at their capitals. */
const KEYS: Record<string, string> = {
  AltFire: "plasmid or second trigger",
  UseActiveAbility: "plasmid",
  HandleReload: "reload",
  BeginFiring: "fire",
  GunButtAndDash: "melee",
  Duck: "crouch",
  ConsumeMedHypo: "first aid",
  ZoomCycle: "zoom",
};
const key = (name: string) => KEYS[name] ?? name.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase();

/**
 * A text of the game as paragraphs to read. The game writes line ends as "\n" in letters, keys as <Mapping=Use> and
 * pictures of buttons as <img src=Button_A>.
 */
export function paragraphs(text: string | undefined): string[] {
  return (text ?? "")
    .replace(/<Mapping=(\w+)>/gi, (_, name: string) => `[${key(name)}]`)
    .replace(/<img src=(?:Button|Key)_(\w+)>/gi, (_, name: string) => `[${name}]`)
    .replace(/<[^<>]*>/g, "")
    .split(/(?:\\r|\\n|[\r\n])+/)
    .map((p) => p.replace(/\s+/g, " ").trim())
    .filter(Boolean);
}
/** The same on one line. */
export const line = (text: string | undefined) => paragraphs(text).join(" ");

/** A name of the game's files as words, for something it has no name for: "Rivet_TrapAmmo" is "Rivet Trap Ammo". */
export const fromId = (id: string) =>
  id
    .replace(/^Player(?=[A-Z])|(BasicPlasmid|_Tonic|Plasmid)$/g, "")
    .replace(/_/g, " ")
    .replace(/([a-z])([A-Z0-9])/g, "$1 $2")
    .trim() || id;
export const nameOf = ({ id, name }: { id: string; name?: string | undefined }) => line(name) || fromId(id);
