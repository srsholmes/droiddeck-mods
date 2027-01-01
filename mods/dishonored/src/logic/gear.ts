import type { TopicData } from "@mods/kit";
import { AMMO } from "../data/ammo.ts";
import type { protocol } from "../protocol.ts";
import { ammoName, ammoText, type Words } from "./words.ts";

type Gear = TopicData<typeof protocol, "gear">;
export interface Item {
  key: string;
  name: string;
  icon?: string | undefined;
  text?: string | undefined;
  /** Missing for what one either has or hasn't. */
  n?: number | undefined;
  of?: number | undefined;
}
export interface Shelf {
  title: string;
  items: Item[];
}

/** Without the sentence that names a button: the game puts in the player's own key there, which is not read. */
const plain = (text: string | undefined) =>
  text
    ?.split(/(?<=[.!?])\s+/)
    .filter((part) => !part.includes("`"))
    .join(" ") || undefined;

/** Everything carried, in the order it is needed: to fight with, for the mission, what opens doors, what Piero built. */
export function shelves(gear: Gear, elixirs: { health?: number | undefined; mana?: number | undefined }, words: Words | undefined): Shelf[] {
  const elixir = (key: string, name: string, words_: string, n: number | undefined): Item[] =>
    n === undefined
      ? []
      : [{ key, name: words?.get(`DisUISelectionType.${words_}`) ?? name, icon: key, text: words?.get(`DisUISelectionType.${words_}_Description`), n }];
  const ammo = gear.ammo.flatMap(({ id, n, of }): Item[] => {
    const a = AMMO[id];
    return a ? [{ key: id, name: ammoName(words, a.key) ?? a.name, icon: a.icon, text: ammoText(words, a.key), n, of }] : [];
  });
  // by name, so that the open one stays open when another is handed in; numbered when there are two of a name
  const seen = new Map<string, number>();
  const keyOf = (kind: string, name: string) => {
    const n = (seen.get(kind + name) ?? 0) + 1;
    seen.set(kind + name, n);
    return `${kind}:${name}:${n}`;
  };
  // the game files its blueprints with the resources; only their picture tells them apart
  const kindOf = (t: Gear["things"][number]) => (t.icon === "BluePrint" ? "blueprint" : t.kind);
  const things = (...kinds: Gear["things"][number]["kind"][]) =>
    kinds.flatMap((kind) =>
      gear.things
        .filter((t) => kindOf(t) === kind)
        .map((t): Item => ({ key: keyOf(kind, t.name), name: t.name, icon: t.icon, text: t.text, n: t.n > 1 ? t.n : undefined })),
    );
  return [
    {
      title: "At hand",
      items: [
        ...elixir("HealthElixir", "Health elixir", "Health", elixirs.health),
        ...elixir("ManaElixir", "Mana elixir", "Mana", elixirs.mana),
        ...ammo,
        ...things("gadget"),
      ],
    },
    {
      title: "For the mission",
      items: [...things("mission", "resource"), ...gear.keys.map((k): Item => ({ key: keyOf("key", k.name), name: k.name, icon: "Key", text: k.text }))],
    },
    { title: "Built by Piero", items: gear.upgrades.map((u): Item => ({ key: keyOf("upgrade", u.name), name: u.name, icon: u.icon, text: plain(u.text) })) },
    { title: "Blueprints", items: things("blueprint") },
  ].filter((s) => s.items.length > 0);
}
