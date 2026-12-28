/** The game's eight elements, by its own number, with the text key of each name. Source: the game's attribute.csv and message files. */
export const ELEMENTS: Record<number, { name: string; key: string; colour: string }> = {
  1: { name: "Fire", key: "MSG_SYSTEM_380", colour: "#ff9a5c" },
  2: { name: "Ice", key: "MSG_SYSTEM_379", colour: "#9fdcff" },
  3: { name: "Lightning", key: "MSG_SYSTEM_378", colour: "#ffe37a" },
  4: { name: "Earth", key: "MSG_SYSTEM_374", colour: "#d9b07a" },
  5: { name: "Water", key: "MSG_SYSTEM_373", colour: "#7fb8ff" },
  6: { name: "Poison", key: "MSG_SYSTEM_377", colour: "#c99cff" },
  7: { name: "Holy", key: "MSG_SYSTEM_375", colour: "#fff6cf" },
  8: { name: "Wind", key: "MSG_SYSTEM_376", colour: "#a9f0c4" },
};
