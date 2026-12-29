/**
 * The 45 lambda caches, in the order of the bits in gamestate.txt.
 * Names and order: the list in server.dll. Map and position: the entities in the maps. Game version 9912070.
 * They match one to one.
 */
export interface Cache {
  id: string;
  map: string;
  at: [number, number, number];
}

const TABLE: [string, string, number, number, number][] = [
  ["KLEINERSLAB", "d1_trainstation_05", -6578, -1011, 46],
  ["CANALSSTATION", "d1_canals_01", 723, -6156, 561],
  ["VENTCRAWL", "d1_canals_01", 557, -5176, 544],
  ["CANALSTUNNEL", "d1_canals_01a", 69, 6024, -41],
  ["SEWERGRATE", "d1_canals_02", -203, -952, -1031],
  ["STEAMPIPE", "d1_canals_03", -261, -440, -920],
  ["CURVEDROOM", "d1_canals_05", 4124, 4966, -62],
  ["SHANTYTOWN", "d1_canals_05", 3868, 4038, -177],
  ["TUNNELLADDER", "d1_canals_06", 7920, 9158, -183],
  ["REDBARN", "d1_canals_06", 4603, 5952, 151],
  ["ZOMBIEAMBUSH", "d1_canals_06", -8152, 11270, 11],
  ["BELOWAPCS", "d1_canals_07", -4755, -14309, -872],
  ["COUNTERWEIGHT", "d1_canals_08", 10244, -7384, -339],
  ["RAILWAYBRIDGE", "d1_canals_08", -6644, 584, -524],
  ["TUNNELPLATFORMS", "d1_canals_09", 6966, -9336, -218],
  ["BANKEDCANAL", "d1_canals_10", 11996, -1911, -154],
  ["CANALWALL", "d1_canals_10", 11164, 9, -330],
  ["CHANNELSPLIT", "d1_canals_12", 456, 10969, 589],
  ["BMEDOCK", "d1_eli_01", -384, 4168, -1368],
  ["GENERATORS", "d1_town_01", 744, -1608, -3569],
  ["CARCRUSHERARENA", "d1_town_01", 784, 1098, -3595],
  ["RAVENHOLMATTIC", "d1_town_01a", 93, 144, -3278],
  ["MINETUNNELEXIT", "d1_town_05", -11402, 4307, 1048],
  ["COASTSHACK", "d2_coast_01", -12712, 696, 1525],
  ["POISONSHACK", "d2_coast_03", -3608, -5960, 616],
  ["GUNSHIPVAN", "d2_coast_04", 2280, 6632, 1196],
  ["SUICIDECITIZEN", "d2_coast_05", -3264, 1312, 1100],
  ["RAILROADSHACK", "d2_coast_07", 1536, 9264, 1728],
  ["COASTABOVEBATTERY", "d2_coast_09", 11136, 8752, -64],
  ["SANDSHACK", "d2_coast_11", 3379, 792, 857],
  ["GMANCACHE", "d2_prison_02", -2328, 1688, 528],
  ["CELLCACHE", "d2_prison_03", -3568, 4024, 192],
  ["POISONLAUNDRY", "d2_prison_05", -1424, 560, 442],
  ["SODAMACHINE", "d2_prison_06", 750, -840, 102],
  ["STREETWARDOGWALL", "d3_c17_02", -10164, -6140, 212],
  ["STREETWARSHACK", "d3_c17_04", -1051, -4873, 350],
  ["STREETWARFENCE", "d3_c17_05", 2504, -4344, 259],
  ["FREEWAYTUNNEL", "d3_c17_06a", 3782, -1786, -243],
  ["DRAWBRIDGE", "d3_c17_06b", 4648, 1960, 435],
  ["PLAZAFENCE", "d3_c17_06b", 4974, 1288, 141],
  ["SEWERSCATWALKS", "d3_c17_08", -1094, -1880, -323],
  ["POISONZOMBIEALCOVE", "d3_c17_08", 1272, -920, -479],
  ["PIPEHOPTUNNEL", "d3_c17_08", 2472, -917, -488],
  ["ENDOFC1712B", "d3_c17_12b", -4336, 580, 170],
  ["EXITCATWALK", "d3_c17_08", 1752, 612, 863],
];

export const CACHES: Cache[] = TABLE.map(([id, map, x, y, z]) => ({ id, map, at: [x, y, z] }));
