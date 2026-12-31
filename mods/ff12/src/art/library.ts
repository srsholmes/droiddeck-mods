import { readBoard, readNames, type Board, type Names } from "./battle.ts";
import { readExitNames, readLayouts, readSlots, type Layout } from "./region.ts";
import { readDirections, readGates, readHunts, type Direction, type Gates, type Hunt } from "./story.ts";
import { decode, KNOWN, readAreas, readLetters, readPeople, readTexts, type Letters } from "./text.ts";

/** Everything the page reads from core.bin except the symbols. What could not be read is missing, and says so in problems. */
export interface Library {
  names: Names | undefined;
  /** Of the twelve licence boards. */
  jobs: readonly (string | undefined)[];
  boards: readonly (Board | undefined)[];
  areas: ReadonlyMap<number, string>;
  /** One a region, in the order of the map files. */
  layouts: readonly Layout[];
  slots: readonly (number | undefined)[];
  exits: ReadonlyMap<number, string>;
  gates: Gates;
  directions: readonly Direction[];
  hunts: readonly Hunt[];
  problems: readonly { what: string; why: string }[];
}
const BOARDS = 12;
/** Where the names of the jobs begin in menu_command.bin. */
const JOB_NAMES = 10100;

/** `load` gives a piece of core.bin or throws. A piece that can't be read costs only what is made from it. */
export async function readLibrary(load: (key: string) => Promise<Uint8Array>): Promise<Library> {
  const problems: { what: string; why: string }[] = [];
  async function part<T>(what: string, keys: string[], read: (...data: Uint8Array[]) => T): Promise<T | undefined> {
    try {
      return read(...(await Promise.all(keys.map(load))));
    } catch (e) {
      problems.push({ what, why: e instanceof Error ? e.message : String(e) });
      return undefined;
    }
  }
  const letters: Letters | undefined = await part("Letters", ["font"], readLetters);
  const known = letters ?? KNOWN;
  const people = (await part("Names in the hunt journal", ["people"], (d) => readPeople(d, known))) ?? new Map<number, string>();
  const [names, jobs, areas, layouts, slots, exits, gates, directions, hunts] = await Promise.all([
    part("Names of items, gambits and licences", ["battle"], (d) => readNames(d, known)),
    part("Names of the licence boards", ["command"], (d) => {
      const texts = readTexts(d);
      return Array.from({ length: BOARDS }, (_, i) => {
        const raw = texts.get(JOB_NAMES + i);
        return raw && decode(raw, known);
      });
    }),
    part("Names of places", ["areas"], (d) => readAreas(d, known)),
    part("Where areas lie", ["location"], readLayouts),
    part("The list of explored areas", ["nav"], readSlots),
    part("Names of exits", ["exits"], (d) => readExitNames(readTexts(d), known)),
    part("What the story opens", ["gates"], readGates),
    part("Where to go next", ["hints", "guide"], (when, texts) => readDirections(when, texts, known)),
    part("The hunt journal", ["quest", "questtext", "questtitle"], (list, journal, titles) => readHunts(list, journal, readTexts(titles), known, people)),
  ]);
  for (const why of names?.problems ?? []) problems.push({ what: "Names of items, gambits and licences", why });
  const boards = await Promise.all(Array.from({ length: BOARDS }, (_, i) => part(`Licence board ${i + 1}`, [`board${i + 1}`], readBoard)));
  return {
    names,
    jobs: jobs ?? [],
    boards,
    areas: areas ?? new Map<number, string>(),
    layouts: layouts ?? [],
    slots: slots ?? [],
    exits: exits ?? new Map<number, string>(),
    gates: gates ?? [],
    directions: directions ?? [],
    hunts: hunts ?? [],
    problems,
  };
}
