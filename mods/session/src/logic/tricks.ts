/** What a place for a trick is called ends with this when it has two: where it begins and where it has to come down. */
const END = /(Start|End|Landing)(\d*)$/;
const CITY = /\b(Philly|Phl|PHL|NYC|SFC)\b/g;
const TYPOS: Record<string, string> = {
  legde: "ledge",
  planterr: "planter",
  "50 50": "50-50",
  "5050": "50-50",
  "handi cap": "handicap",
  "side walk": "sidewalk",
  centre: "center",
};
/** The makers' name as words. `known`: names of places here, which keep their capitals. */
export function wordsOf(raw: string, known: readonly string[] = []): string {
  let s = raw
    .replace(/^CIty/, "City")
    .replace(/_CIty/, "_City")
    .replace(/[_-]+/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/([A-Z])([A-Z][a-z])/g, "$1 $2")
    .replace(/([A-Za-z])(\d)/g, "$1 $2")
    .replace(/(\d)([A-Za-z])/g, "$1 $2");
  s =
    s
      .replace(CITY, " ")
      .replace(/\b(Spot|Quest|Loc)\b/g, " ")
      .replace(/ +/g, " ")
      .trim() || s;
  s = s.replace(/([A-Za-z]) 2 (?=[A-Za-z])/g, "$1 to ").replace(/ \d{1,2}$/, "");
  s = s.replace(/\b[A-Z]?[a-z]+\b/g, (w) => w.toLowerCase());
  for (const [from, to] of Object.entries(TYPOS)) s = s.replace(new RegExp(`\\b${from}\\b`, "g"), to);
  for (const k of known) if (k.length > 3) s = s.replace(new RegExp(`\\b${k.replace(/[^\w ]/g, ".")}\\b`, "i"), k);
  return s.slice(0, 1).toUpperCase() + s.slice(1);
}

/** The makers' name of a place without which end of it that is. */
export const baseOf = (name: string): string => {
  const end = END.exec(name);
  return end && end.index > 0 ? name.slice(0, end.index) + end[2] : name;
};

/** Words for what one does, in any of the spellings the makers use. Not "gap", "bank" or "line": those say what a place is. */
const TRICK =
  /^(\d+-\d+|180|360|540|720|900|(kick|heel|hard|tre|var[iy]al|pop|inward|laser|nollie|trick|front|back|salt)?-?(flip|foot)s?|(nose|tail|board|lip|blunt|dark|power|crook|slappy)?-?(slide|grind|blunt|stall|pick)s?|(nose|tail)|ollies?|nollies?|nolly|manuals?|mann(y|ies)|kick|heel|hard|tre|varial|pop|inward|laser|shov(e|eit|it)|shuv(it)?|it|impossible|big-?spin|spin|hippy|hippie|jump|comply|boneless|caballerial|cab|half-?cab|smith|feeble|willy|salad|crooks?|crooked|krooks?|hurricane|suski|slappy|slappies|wall-?(ride|ie)|ride|ender|trick|switch|sw|fakie|fs|bs|front-?side|back-?side|regular|goofy|revert|late)$/i;
/** Words for what stands there: no name of anybody. */
const THING =
  /^(ledges?|stairs?|stair-?case|steps?|rails?|hand-?rails?|bench(es)?|gaps?|sets?|double|triple|streets?|side-?walk|curbs?|kerbs?|planters?|hubbas?|banks?|walls?|ramps?|quarter|pads?|blocks?|tables?|barriers?|bars?|flat|bump|kinked|kink|lines?|left|right|middle|center|big|small|high|long|low|short|up|down|top|out|in|drop|round|curved|straight|wide|narrow|side|sideways|corner|old|new|red|blue|green|yellow|white|black|fountain|trash|can|cans|tree|grass|gate|door|sign|handicap|plaza|park|square|school|church|bridge|station|water|city|hall|north|south|east|west|to|over|the|of|and|a|from|\d{1,2})$/i;
const SMALL = /^(to|over|the|of|and|a|from|in|or)$/i;
export const isTrick = (word: string): boolean => TRICK.test(word);
const letters = (s: string) => s.toLowerCase().normalize("NFD").replace(/[^a-z]/g, ""); // prettier-ignore

/** Whether a word is the name of one of them, or short for it. */
export function isPerson(word: string, who: readonly (string | undefined)[]): boolean {
  if (THING.test(word)) return false;
  const w = letters(word).replace(/s$/, "");
  // the game also writes "Ann Example Old Park line" there: what comes after so long a name is a place
  const each = who.flatMap((p) => (p ?? "").split(/\s*[&,/]\s*| and /));
  const names = each.map((p) => p.split(/[\s.'"-]+/).filter(Boolean)).flatMap((p) => (p.length > 3 ? p.slice(0, 2) : p));
  const people = names.map(letters).filter((p) => p.length > 2);
  return w.length > 2 && people.some((p) => p.startsWith(w) || (p.length > 3 && w.startsWith(p)));
}
/** The longest of them that is in the name as whole words, and where: a park is not in "Parker". */
function placeIn(name: string, known: readonly string[]): { place: string; from: number } | undefined {
  for (const place of [...known].sort((a, b) => b.length - a.length)) {
    const at = place.length > 3 ? new RegExp(`(?<![\\w])${place.replace(/[^\w ]/g, "\\$&")}(?![\\w])`, "i").exec(name) : null;
    if (at) return { place, from: at.index };
  }
  return undefined;
}

/**
 * The name of a spot without what it gives away: words for tricks, and the names of those who did something there. Undefined when nothing
 * is left. `who`: of the spot's own tricks; undefined for one whose words are not read yet, empty where the game does not say, and then only words that are no names stay.
 */
export function quietName(name: string, who: readonly (string | undefined)[], known: readonly string[] = []): string | undefined {
  // the names of places here are said as they are
  const { place, from } = placeIn(name, known) ?? { from: -1 };
  const sure = who.every(Boolean);
  const clean = (s: string) =>
    s
      .replace(/\b([5]) (0)\b/g, "$1-$2")
      .split(" ")
      .filter((w) => w && !TRICK.test(w) && (THING.test(w) || (sure && !isPerson(w, who))));
  const words = place ? [...clean(name.slice(0, from)), place, ...clean(name.slice(from + place.length))] : clean(name);
  while (words.length && SMALL.test(words[0]!)) words.shift();
  while (words.length && SMALL.test(words.at(-1)!)) words.pop();
  const left = words.filter((w) => !/^\d+$/.test(w)).length ? words.join(" ") : "";
  return left ? left.slice(0, 1).toUpperCase() + left.slice(1) : undefined;
}
