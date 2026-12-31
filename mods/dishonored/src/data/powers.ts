/** Corvo's ten powers in the order of the game's journal: the six to cast, then the four that are always on.
 * Ids and pictures: DefaultUI.ini and RPG.int of the game. The names stand in until RPG.int is read. */
export const POWERS = [
  { id: "Blink", name: "Blink", picture: "BlinkBig" },
  { id: "DarkVision", name: "Dark Vision", picture: "DarkVisionBig" },
  { id: "DevouringSwarm", name: "Devouring Swarm", picture: "RatSwarmBig" },
  { id: "Possess", name: "Possession", picture: "PossessionBig" },
  { id: "BendTime", name: "Bend Time", picture: "BendTimeBig" },
  { id: "WindBlast", name: "Windblast", picture: "WindblastBig" },
  { id: "Vitality", name: "Vitality", picture: "VitalityBig" },
  { id: "BloodThirsty", name: "Blood Thirsty", picture: "BloodThirstyBig" },
  { id: "Celerity", name: "Agility", picture: "AgilityBig" },
  { id: "ShadowKill", name: "Shadow Kill", picture: "ShadowKillBig" },
] as const;
