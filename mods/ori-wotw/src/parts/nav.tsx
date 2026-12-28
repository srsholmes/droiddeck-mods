import type { Art } from "../art/use-art.ts";
import { Icon } from "./icon.tsx";

export type Page = "map" | "ori" | "quests" | "setup";

const items = [
  { page: "map", name: "Map", glyph: "map", texture: "mapstoneIcon" },
  { page: "ori", name: "Ori", glyph: "ori", texture: "worldMapPlayerMarker" },
  { page: "quests", name: "Quests", glyph: "quest", texture: "uiQuestObject1MapIcon" },
] as const;

/** Three round emblems: down the right edge, or along the bottom when the panel is upright. */
export function Nav({ art, page, onChange }: { art: Art; page: Page; onChange(page: Page): void }) {
  return (
    <nav className="nav">
      {items.map((i) => (
        <button key={i.page} type="button" aria-pressed={page === i.page} onClick={() => onChange(i.page)} className="emblem">
          <Icon art={art} texture={i.texture} glyph={i.glyph} className="h-[32px] w-[32px]" />
          <span className="spoken">{i.name}</span>
        </button>
      ))}
    </nav>
  );
}
