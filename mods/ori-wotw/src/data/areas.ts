/**
 * The areas of the game's map. Numbers, bounds and texture names: from the game's own data (build 5845748).
 * Names: as the game shows them. bounds: left, bottom, right, top of the painted map, in game units.
 * light: our choice, from the area's painting.
 */
export interface Area {
  name: string;
  bounds: [number, number, number, number];
  painting: string;
  light: string;
}

export const areas: Record<number, Area> = {
  1: { name: "Inkwater Marsh", bounds: [-1087.3, -4581.4, -206.7, -4154.9], painting: "willOfTheWispsAreaIcon", light: "#e0a24a" },
  2: { name: "Kwolok's Hollow", bounds: [-412.8, -4460.3, 350.5, -4144], painting: "kwolokAreaIcon", light: "#b9c25a" },
  3: { name: "Wellspring Glades", bounds: [-702.9, -4203.3, -148.8, -3991.7], painting: "wellspringGladesAreaIcon", light: "#f09a4a" },
  4: { name: "The Wellspring", bounds: [-1388.5, -4132.4, -520.6, -3594.1], painting: "waterMillAreaIcon", light: "#d8b25a" },
  5: { name: "Midnight Burrows", bounds: [-962.5, -4637.3, -574.1, -4503.6], painting: "howlsOriginAreaIcon", light: "#8f7bff" },
  6: { name: "Silent Woods", bounds: [335.5, -4253.5, 1478.3, -3610.7], painting: "petrifiedForestAreaIcon", light: "#4fb6dc" },
  7: { name: "Baur's Reach", bounds: [-598.7, -4115.2, 116.3, -3696.3], painting: "winterForestRaceAreaIcon", light: "#5fd0f2" },
  8: { name: "Luma Pools", bounds: [-2016.6, -4308.7, -781.8, -3964.3], painting: "lagoonAreaIcon", light: "#f07ac0" },
  9: { name: "Mouldwood Depths", bounds: [102.1, -4600.5, 809, -4316.6], painting: "cordycepsAreaIcon", light: "#d99a3c" },
  11: { name: "Windswept Wastes", bounds: [1470.4, -4032.9, 2120.8, -3536.6], painting: "winsweptWastesAreaIcon", light: "#ff7a45" },
  13: { name: "Windtorn Ruins", bounds: [1955.7, -4060.2, 2380.5, -3560.9], painting: "desertRuinsAreaIcon", light: "#ff8a3c" },
  14: { name: "Willow's End", bounds: [267.4, -3981.5, 1275.6, -3482.9], painting: "willowsEndAreaIcon", light: "#f04fb0" },
};
