import { HEROES } from "../data/heroes.ts";
import { Face, Window } from "./art.tsx";

interface Hero {
  id: number;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
}

/** The heroes in front, a line each with health and magic. */
export function Heroes({ heroes, names }: { heroes: readonly Hero[]; names: ReadonlyMap<number, string> }) {
  if (!heroes.length) return null;
  return (
    <Window className="shrink-0 px-2 py-0.5">
      {heroes.map((h) => {
        const name = names.get(h.id) ?? HEROES[h.id]!.name;
        return (
          <p key={h.id} className="flex items-center gap-3 py-[3px]">
            <Face hero={h.id} name={name} size={32} />
            <span className="min-w-0 flex-1 truncate">{name}</span>
            <span className={h.hp * 3 < h.maxHp ? "text-danger" : ""}>{h.hp > 0 ? `${h.hp}/${h.maxHp}` : "is down"}</span>
            <span className="w-[84px] whitespace-nowrap text-right">
              <span className="soft">MP</span> {h.mp}/{h.maxMp}
            </span>
          </p>
        );
      })}
    </Window>
  );
}
