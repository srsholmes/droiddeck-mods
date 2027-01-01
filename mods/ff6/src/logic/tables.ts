/** Turns the game's own CSV tables and message file into lookups. Nothing here is shipped: the player's files are read at run time. */

type Row = Record<string, string>;

export function csv(text: string): Row[] {
  const lines = text.split(/\r?\n/).filter(Boolean);
  const head = (lines.shift() ?? "").split(",");
  return lines.map((line) => {
    const cells = line.includes('"')
      ? [...line.matchAll(/("(?:[^"]|"")*"|[^,]*)(?:,|$)/g)].map((m) => m[1]!.replace(/^"|"$/g, "").replaceAll('""', '"'))
      : line.split(",");
    return Object.fromEntries(head.map((key, i) => [key, cells[i] ?? ""]));
  });
}

export function messages(text: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const line of text.split(/\r?\n/)) {
    const tab = line.indexOf("\t");
    if (tab > 0) out.set(line.slice(0, tab), clean(line.slice(tab + 1)));
  }
  return out;
}

/** Drops the game's icon and layout marks, such as <IC_SCR>. */
const clean = (s: string) => s.replace(/<[^>]*>/g, "").trim();

export interface Skill {
  name: string;
  /** Element 1-8. Missing: none. */
  element?: number;
  power: number;
  mp: number;
  kind: "magic" | "blitz" | "magitek" | "other";
  /** Missing: one target, or one at will. */
  hits?: "enemies" | "everyone";
}
export interface Monster {
  name?: string;
  boss: boolean;
  level: number;
  hp: number;
  /** [element, kind], as in the protocol's battle topic. */
  res: [number, number][];
  /** Names of what can be stolen: often, and rarely. */
  steal: { common?: string; rare?: string };
  /** Bundle and file of the picture. */
  picture?: { bundle: string; file: string };
}
export interface Room {
  /** "Map_30521_1". */
  room: string;
  /** "map_30521". */
  bundle: string;
  area: number;
  title?: string;
  /** Floor name is the area's name when the room has no title. */
  areaName?: string;
}
export interface Tables {
  rooms: Map<number, Room>;
  /** Names of items, spells and espers by content id. */
  names: Map<number, string>;
  skills: Map<number, Skill>;
  monsters: Map<number, Monster>;
  /** Backdrop bundle by monster party. */
  backdrops: Map<number, string>;
  /** What each esper teaches: spell and how many percent per magic point. */
  espers: Map<number, { spell: number; rate: number }[]>;
  text: Map<string, string>;
}

/** ability.csv renge_id, checked against the game's own descriptions. */
const HITS: Record<string, Skill["hits"]> = { "9": "everyone", "16": "enemies" };
const KIND: Record<string, Skill["kind"]> = { "2": "magic", "602": "blitz", "604": "magitek" };

/** `file` returns a table by name, for example "monster". */
export function readTables(file: (name: string) => string, message: string): Tables {
  const text = messages(message);
  const word = (key?: string) => (key && text.get(key)) || undefined;
  const byId = (name: string) => new Map(csv(file(name)).map((r) => [r.id ?? "", r]));
  const num = (s?: string) => Number(s) || 0;

  const areas = byId("area");
  const contents = byId("content");
  const abilities = byId("ability");
  const pictures = byId("monster_asset");
  const scenes = byId("battle_background_asset");
  const res = new Map<string, [number, number][]>();
  for (const r of csv(file("attribute_group"))) res.set(r.group_id!, [...(res.get(r.group_id!) ?? []), [num(r.attribute_id), num(r.type_id)]]);

  const names = new Map<number, string>();
  const skills = new Map<number, Skill>();
  for (const [id, c] of contents) {
    const name = word(c.mes_id_name);
    if (!name) continue;
    names.set(num(id), name);
    const a = c.type_id === "4" ? abilities.get(c.type_value ?? "") : undefined;
    if (a)
      skills.set(num(id), {
        name,
        element: num(a.attribute_id) || undefined,
        power: num(a.standard_value),
        mp: num(a.use_value),
        kind: KIND[a.type_id ?? ""] ?? "other",
        hits: HITS[a.renge_id ?? ""],
      });
  }

  const rooms = new Map<number, Room>();
  for (const r of csv(file("map")))
    rooms.set(num(r.id), {
      room: r.map_name!,
      bundle: r.asset_name!,
      area: num(r.area_id),
      title: word(r.map_title),
      areaName: word(areas.get(r.area_id ?? "")?.area_name),
    });

  const monsters = new Map<number, Monster>();
  for (const r of csv(file("monster"))) {
    const p = pictures.get(r.monster_asset_id ?? "");
    monsters.set(num(r.id), {
      name: word(r.mes_id_name),
      boss: num(r.boss) > 0,
      level: num(r.lv),
      hp: num(r.hp),
      res: res.get(r.resistance_attribute ?? "") ?? [],
      steal: { common: names.get(num(r.steal_content_id1)), rare: names.get(num(r.steal_content_id2)) },
      picture: p && { bundle: p.group_name!, file: `${p.group_name}_${p.asset_name}`.toUpperCase() },
    });
  }

  const backdrops = new Map<number, string>();
  for (const r of csv(file("monster_party"))) {
    const name = scenes.get(r.battle_background_asset_id ?? "")?.asset_name;
    if (name) backdrops.set(num(r.id), name);
  }

  const espers: Tables["espers"] = new Map();
  for (const r of csv(file("learning"))) {
    if (r.type_id !== "2") continue;
    const esper = num(r.value1);
    espers.set(esper, [...(espers.get(esper) ?? []), { spell: num(r.content_id), rate: num(r.value2) }]);
  }
  return { rooms, names, skills, monsters, backdrops, espers, text };
}
