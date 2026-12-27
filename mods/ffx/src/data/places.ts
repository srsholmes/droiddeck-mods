import { ROOMS } from "./rooms.ts";

/** Which of the game's paintings (names of the files in FFXDS/cache) belongs behind a room. Our own choice. */
const PAINTINGS: [RegExp, string][] = [
  [/^Besaid/, "besaid"],
  [/^Kilika/, "kilika"],
  [/^(Luca|Stadium|Theater)/, "luca"],
  [/^(Moonflow|Boathouse|Riding)/, "moonflow"],
  [/^(Guadosalam|Mansion|Road to Farplane)/, "guado"],
  [/Farplane/, "farplane"],
  [/^Thunder Plains · Agency/, "thunder"],
  [/^Macalania Woods/, "woods"],
  [/^(Macalania|Lake Macalania)/, "macalania"],
  [/^Bevelle/, "bevelle"],
  [/^Calm Lands/, "calm"],
  [/^(Gagazet|Road to the Zanarkand)/, "gagazet"],
  [/^(Zanarkand Ruins|Dome|Zanarkand · Yunalesca)/, "ruins"],
  [/^Zanarkand/, "dream"],
];

/** undefined: no painting of that place, so the plain water is shown. */
export function painting(room: number, battle = false): string | undefined {
  const name = ROOMS[room];
  const found = name && PAINTINGS.find(([of]) => of.test(name))?.[1];
  return (battle && found === "woods" ? "glade" : found) || undefined;
}
