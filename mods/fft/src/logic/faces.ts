/**
 * Which portrait of the game (wldface_<number>_<colour>) shows someone. The rules for jobs and monsters and
 * the exception for Agrias are ivalice-trainer's (MIT); all were compared with the pictures by eye.
 */
type Someone = { who: number; job: number; gender?: "male" | "female" | "monster" | undefined };

/** People whose own number has no picture, or someone else's: the number of another entry with their name. */
const ELSEWHERE: Record<number, number> = {
  17: 23, // Gaffgarion
  18: 26, // Marach
  20: 48, // Alma
  22: 34, // Mustadio
  30: 52, // Agrias: picture 30 is an old man
  40: 32, // Wiegraf
  41: 25, // Rapha
  42: 47, // Meliadoul
  44: 48, // Alma
  51: 8, // Zalbaag
};
const FIRST_JOB = 0x4a;
const FIRST_MONSTER = 0x5e;
const LAST_MONSTER = 0x8d;
/** The early battles have monsters with a job number of their own, and the looks of an ordinary one. */
const EARLY_MONSTERS: Record<number, number> = {
  169: 0x67, // Red Panther
  170: 0x61, // Goblin
  171: 0x62, // Black Goblin
  172: 0x64, // Bomb
  173: 0x5e, // Chocobo
};
const CONSTRUCT_8 = 0x91;
/** Pictures from here on are soldiers and monsters, not people. */
const PEOPLE = 96;

const file = (number: number, colour = 8) => `${String(number).padStart(3, "0")}_${String(colour).padStart(2, "0")}`;

/** "052_08", or nothing when the game gives too little to be sure. The file may still not exist. */
export function faceOf({ who, job: own, gender }: Someone): string | undefined {
  const job = EARLY_MONSTERS[own] ?? own;
  if (job === CONSTRUCT_8) return file(154);
  if (job >= FIRST_MONSTER && job <= LAST_MONSTER) {
    /* three kinds share a picture in three colours */
    const kind = job - FIRST_MONSTER;
    return file(134 + Math.floor(kind / 3), 8 + (kind % 3));
  }
  if (who > 0 && who < PEOPLE) return file(ELSEWHERE[who] ?? who);
  const row = job - FIRST_JOB;
  if (row < 0 || row > 19) return undefined;
  if (row === 17) return file(130); // Bard, men only
  if (row === 18) return file(131); // Dancer, women only
  if (gender !== "male" && gender !== "female") return undefined;
  return file((row === 19 ? 132 : 96 + 2 * row) + (gender === "female" ? 1 : 0));
}
