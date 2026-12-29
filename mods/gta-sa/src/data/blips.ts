/**
 * The game's map icons: number, picture in the game's files (T_radar_<name>_BC), and what it stands for.
 * Numbers: the icon table of San Andreas as the modding community documents it (facts). Friends' names are left out
 * on purpose: the page says "Contact".
 */
export interface Icon {
  art?: string;
  name: string;
}
const contact = (art: string): Icon => ({ art, name: "Contact" });
export const SPRAY = 63;
export const WAYPOINT = new Set([41, 64]);
export const ICONS: Record<number, Icon> = {
  0: { name: "Marked place" },
  5: { art: "airYard", name: "Airport" },
  6: { art: "ammugun", name: "Ammu-Nation" },
  7: { art: "barbers", name: "Barber" },
  8: contact("BIGSMOKE"),
  9: { art: "boatyard", name: "Boat yard" },
  10: { art: "burgerShot", name: "Burger Shot" },
  11: { art: "bulldozer", name: "Quarry" },
  12: contact("CATALINAPINK"),
  13: contact("CESARVIAPANDO"),
  14: { art: "chicken", name: "Cluckin' Bell" },
  15: contact("CJ"),
  16: contact("CRASH1"),
  17: { art: "diner", name: "Diner" },
  18: { art: "emmetGun", name: "Gun dealer" },
  19: { art: "enemyAttack", name: "Attack on your turf" },
  20: { art: "fire", name: "Fire" },
  21: { art: "girlfriend", name: "Girlfriend" },
  22: { art: "hostpital", name: "Hospital" },
  23: contact("LocoSyndicate"),
  24: contact("MADDOG"),
  25: { art: "mafiaCasino", name: "Casino" },
  26: contact("MCSTRAP"),
  27: { art: "modGarage", name: "Tuning garage" },
  28: contact("OGLOC"),
  29: { art: "pizza", name: "Pizza Stack" },
  30: { art: "police", name: "Police station" },
  31: { art: "propertyG", name: "Property for sale" },
  32: { art: "propertyR", name: "Property" },
  33: { art: "race", name: "Race" },
  34: contact("RYDER"),
  35: { art: "saveGame", name: "Safehouse" },
  36: { art: "school", name: "School" },
  37: { art: "qmark", name: "Unknown" },
  38: contact("SWEET"),
  39: { art: "tattoo", name: "Tattoo parlour" },
  40: contact("THETRUTH"),
  41: { art: "waypoint", name: "Your waypoint" },
  42: contact("TorenoRanch"),
  43: contact("triads"),
  44: { art: "triadsCasino", name: "Casino" },
  45: { art: "tshirt", name: "Clothes" },
  46: contact("WOOZIE"),
  47: contact("ZERO"),
  48: { art: "dateDisco", name: "Club" },
  49: { art: "dateDrink", name: "Bar" },
  50: { art: "dateFood", name: "Restaurant" },
  51: { art: "truck", name: "Trucking" },
  52: { art: "cash", name: "Money to collect" },
  53: { art: "Flag", name: "Checkpoint" },
  54: { art: "gym", name: "Gym" },
  55: { art: "impound", name: "Impound lot" },
  56: { art: "light", name: "Marked place" },
  57: { art: "runway", name: "Runway" },
  58: { art: "gangB", name: "Gang" },
  59: { art: "gangP", name: "Gang" },
  60: { art: "gangY", name: "Gang" },
  61: { art: "gangN", name: "Gang" },
  62: { art: "gangG", name: "Gang" },
  63: { art: "spray", name: "Pay 'n' Spray" },
  64: { art: "waypoint", name: "Your waypoint" },
};
export const picture = (art: string) => `T_radar_${art}_BC`;
