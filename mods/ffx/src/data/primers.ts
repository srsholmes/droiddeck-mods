/**
 * Where the 26 Al Bhed Primers lie, I first, and the rooms it is worth saying so in.
 * The places come from BaileyPillon/spira-companion-releases (MIT), app/assets/ffx-collections.js; the words are ours.
 * lost: gone for good from this point of the story on, in the game's own counter; from the same source, app/assets/ffx-progress.js.
 */
export interface Primer {
  area: string;
  where: string;
  rooms: readonly number[];
  lost?: number;
}

const home = [130, 219, 275, 276, 280, 286, 303];

export const PRIMERS: readonly Primer[] = [
  { area: "Salvage Ship", where: "On deck, at the stern", rooms: [71] },
  { area: "Besaid Village", where: "In the Crusaders’ lodge", rooms: [17, 60, 68, 133] },
  { area: "S.S. Liki", where: "In the engine room", rooms: [148, 150] },
  { area: "Kilika", where: "On the tavern’s counter", rooms: [151] },
  { area: "S.S. Winno", where: "On the bridge", rooms: [169, 185, 237] },
  { area: "Luca", where: "In the visitors’ locker room", rooms: [72, 73] },
  { area: "Luca", where: "In the theater’s reception", rooms: [158, 170] },
  { area: "Mi’ihen Highroad", where: "Talk to Rin at the agency", rooms: [171] },
  { area: "Mi’ihen Highroad", where: "Just past the agency", rooms: [115] },
  { area: "Mushroom Rock Road", where: "On a narrow side path", rooms: [92] },
  { area: "Djose Highroad", where: "Behind a stone pillar", rooms: [93] },
  { area: "Moonflow", where: "At the north wharf", rooms: [189, 190, 236] },
  { area: "Guadosalam", where: "On the floor of a house", rooms: [135, 173, 174] },
  { area: "Thunder Plains", where: "Talk to Rin at the agency", rooms: [263] },
  { area: "Macalania Woods", where: "Near the save sphere", rooms: [221] },
  { area: "Lake Macalania", where: "Outside the agency, left", rooms: [164, 331] },
  { area: "Bikanel", where: "In the ruins", rooms: [137] },
  { area: "Bikanel", where: "Along the main way", rooms: [137] },
  { area: "Home", where: "Somewhere in Home", rooms: home, lost: 2000 },
  { area: "Home", where: "Somewhere in Home", rooms: home, lost: 2000 },
  { area: "Home", where: "Somewhere in Home", rooms: home, lost: 2000 },
  { area: "Bevelle", where: "On the way in", rooms: [180, 181, 182, 205, 208, 330], lost: 2221 },
  { area: "Calm Lands", where: "Far northwest corner", rooms: [223] },
  { area: "Remiem Temple", where: "Down the path on the left", rooms: [290] },
  { area: "Cavern of the Stolen Fayth", where: "Near the save sphere", rooms: [56] },
  { area: "Omega Ruins", where: "Near chests in the west", rooms: [258, 271] },
];
