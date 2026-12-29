/** The game's names for its areas, and the light that falls into the page there: our choice, from the painted maps. */
const lights: Record<string, string> = {
  sunkenGlades: "#5fb4e8",
  hollowGrove: "#e8a24a",
  moonGrotto: "#5fc3a8",
  ginsoTree: "#e0904a",
  thornfeltSwamp: "#a8d86a",
  valleyOfTheWind: "#e8c86a",
  mistyWoods: "#5fc8d8",
  forlornRuins: "#6f9cff",
  sorrowPass: "#f0b060",
  mangrove: "#8fd8f0",
  mountHoru: "#ff6a3c",
};
export const lightOf = (area: string | undefined) => (area && lights[area]) || "#4f8fd0";
