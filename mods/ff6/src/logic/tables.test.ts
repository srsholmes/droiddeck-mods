import { expect, test } from "vitest";
import { csv, messages, readTables } from "./tables.ts";

test("reads quoted cells and drops the game's icon marks", () => {
  expect(csv('id,name\r\n1,"a,""b"""\r\n2,c\r\n')).toEqual([
    { id: "1", name: 'a,"b"' },
    { id: "2", name: "c" },
  ]);
  expect(messages("K\t<IC_X>Spark\nbroken").get("K")).toBe("Spark");
});

test("joins the tables into lookups", () => {
  const files: Record<string, string> = {
    area: "id,area_name\n5,A",
    content: "id,mes_id_name,type_id,type_value\n70,S,4,3\n80,I,1,1\n90,E,9,1",
    ability: "id,attribute_id,standard_value,use_value,type_id,renge_id\n3,1,21,4,2,16",
    monster_asset: "id,group_name,asset_name\n8,mn_x,c00",
    battle_background_asset: "id,asset_name\n6,bg_x",
    attribute_group: "id,group_id,attribute_id,type_id\n1,33,6,1",
    map: "id,map_name,asset_name,area_id,map_title\n396,Map_1,map_1,5,None",
    monster: "id,mes_id_name,boss,lv,hp,resistance_attribute,steal_content_id1,steal_content_id2,monster_asset_id\n264,M,1,22,3270,33,80,0,8",
    monster_party: "id,battle_background_asset_id\n439,6",
    learning: "id,type_id,value1,value2,content_id\n1,2,90,10,70",
  };
  const t = readTables((n) => files[n]!, "A\tArea\nS\tSpark\nI\tRing\nM\tBoss\nE\tEsper");
  expect(t.rooms.get(396)).toEqual({ room: "Map_1", bundle: "map_1", area: 5, title: undefined, areaName: "Area" });
  expect(t.skills.get(70)).toEqual({ name: "Spark", element: 1, power: 21, mp: 4, kind: "magic", hits: "enemies" });
  expect(t.monsters.get(264)).toMatchObject({
    name: "Boss",
    boss: true,
    res: [[6, 1]],
    steal: { common: "Ring", rare: undefined },
    picture: { bundle: "mn_x", file: "MN_X_C00" },
  });
  expect(t.backdrops.get(439)).toBe("bg_x");
  expect(t.espers.get(90)).toEqual([{ spell: 70, rate: 10 }]);
});
