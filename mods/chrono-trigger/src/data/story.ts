/**
 * The story by the game's own counter. What each value means was learnt from ctrando (MIT) and foresight's notes, as facts;
 * the words are ours. `flag` is a number in the game's flag memory, where 0 is the counter itself, and a bit in it.
 */
export type Era = "1000" | "600" | "2300" | "65m" | "12000" | "end";
export const ERAS: Readonly<Record<Era, string>> = {
  "1000": "1000 A.D.",
  "600": "600 A.D.",
  "2300": "2300 A.D.",
  "65m": "65,000,000 B.C.",
  "12000": "12,000 B.C.",
  end: "The End of Time",
};
/** The game keeps the names of an era's places together; this is the number of each group. */
export const ERA_OF_BANK: Readonly<Record<number, Era>> = { 42: "1000", 41: "600", 43: "2300", 39: "65m", 40: "12000" };

/** What comes next, from this value of the counter on. */
export const NEXT: readonly { from: number; era: Era; text: string }[] = [
  { from: 0, era: "1000", text: "Visit the fair in Leene Square." },
  { from: 6, era: "1000", text: "Look for Lucca’s show at the back of the fair." },
  { from: 12, era: "600", text: "Go down Truce Canyon and through the forest to Guardia Castle." },
  { from: 15, era: "600", text: "See the queen in her chamber, up the tower of the castle." },
  { from: 16, era: "600", text: "Meet Lucca in the castle’s hall." },
  { from: 18, era: "600", text: "Search the cathedral west of the forest." },
  { from: 27, era: "600", text: "Go back to the queen’s chamber in Guardia Castle." },
  { from: 33, era: "600", text: "Take the gate in Truce Canyon home." },
  { from: 39, era: "1000", text: "Bring Marle home to Guardia Castle." },
  { from: 45, era: "1000", text: "Get out of the castle’s prison." },
  { from: 51, era: "2300", text: "Go through Site 16 to Arris Dome and look for food below it." },
  { from: 54, era: "2300", text: "Tell Doan in Arris Dome what you found." },
  { from: 55, era: "2300", text: "Cross Site 32 to Proto Dome." },
  { from: 60, era: "2300", text: "Turn the power on in the Derelict Factory." },
  { from: 63, era: "2300", text: "Go back to Proto Dome." },
  { from: 72, era: "end", text: "Speak with the old man, then look behind the door." },
  { from: 0x4e, era: "1000", text: "Take the light to Medina, then see the smith in the cabin." },
  { from: 0x51, era: "1000", text: "Go through Heckran Cave, home to Truce." },
  { from: 0x54, era: "600", text: "Go to Zenan Bridge." },
  { from: 0x57, era: "600", text: "Fetch rations from the cook in Guardia Castle." },
  { from: 0x5a, era: "600", text: "Fight for Zenan Bridge." },
  { from: 0x5d, era: "600", text: "Climb the Denadoro Mountains." },
  { from: 0x63, era: "600", text: "See Tata in Porre, then Frog in the Cursed Woods." },
  { from: 0x69, era: "600", text: "Look in Frog’s home once more." },
  { from: 0x6c, era: "1000", text: "Show the broken blade to Melchior." },
  { from: 0x6f, era: "65m", text: "Look for red stone. Follow Ayla to Ioka." },
  { from: 0x78, era: "65m", text: "Follow the tracks into the Forest Maze." },
  { from: 0x7c, era: "65m", text: "Get the gate key back in the Reptite Lair." },
  { from: 0x7e, era: "1000", text: "Bring the red stone to Melchior." },
  { from: 0x84, era: "600", text: "Bring the sword to Frog." },
  { from: 0x87, era: "600", text: "Open the Magic Cave in the east." },
  { from: 0x88, era: "600", text: "Get through Fiendlord’s Keep." },
  { from: 0x8a, era: "65m", text: "Look for Ayla’s people." },
  { from: 0x8e, era: "65m", text: "Look for Ayla in Laruba, north of the forest." },
  { from: 0x90, era: "65m", text: "Climb the Dactyl Nest." },
  { from: 0x96, era: "65m", text: "Get through the Tyranno Lair." },
  { from: 0x9f, era: "12000", text: "Take the skyway up and visit Zeal Palace." },
  { from: 0xa5, era: "12000", text: "Charge the pendant in Zeal Palace." },
  { from: 0xab, era: "2300", text: "Open the sealed door in Keeper’s Dome." },
  { from: 0xb4, era: "12000", text: "Beat the beast in its den below Algetty." },
  { from: 0xb7, era: "12000", text: "Climb the Mountain of Woe." },
  { from: 0xba, era: "12000", text: "Go back up to Zeal Palace." },
  { from: 0xc9, era: "12000", text: "Get to the bottom of the Ocean Palace." },
  { from: 0xcd, era: "12000", text: "Speak with the elder in the surviving village." },
  { from: 0xcf, era: "12000", text: "Get your things back and leave the Blackbird." },
  { from: 0xd2, era: "12000", text: "Go to the North Cape." },
  { from: 0xd4, era: "end", text: "Speak with the old man at the End of Time. Every era is open now." },
];

/** Places the story takes away: shown from `from`, gone once the counter is above `last`. Names as in map.txt. */
export const CLOSING: readonly { place: string; bank: number; from: number; last: number }[] = [
  { place: "Fiendlord's Keep", bank: 41, from: 0x88, last: 0x89 },
  { place: "Tyranno Lair", bank: 39, from: 0x96, last: 0x99 },
  { place: "Mountain of Woe", bank: 40, from: 0xb7, last: 0xb9 },
  { place: "Ocean Palace", bank: 40, from: 0xc9, last: 0xcc },
];

/** From here on every era is open, and with it the side stories. Nothing of them is told before. */
export const OPEN_WORLD = 0xd4;
export type Flag = readonly [at: number, bits: number];
export const SIDE_STORIES: readonly { era: Era; name: string; where: string; done: readonly Flag[] }[] = [
  { era: "2300", name: "Someone lost", where: "Death Peak", done: [[0x057, 0x40]] },
  { era: "600", name: "The knight’s ghost", where: "Northern Ruins", done: [[0x1a3, 0x40]] },
  { era: "600", name: "Fiona’s forest", where: "Sunken Desert", done: [[0x19e, 0x02]] },
  { era: "600", name: "Ozzie’s last stand", where: "Ozzie’s Fort", done: [[0x1a1, 0x80]] },
  {
    era: "600",
    name: "The Rainbow Shell",
    where: "Giant’s Claw",
    done: [
      [0x0a7, 0x40],
      [0x050, 0x40],
    ],
  },
  { era: "2300", name: "The Sun Stone", where: "Sun Temple", done: [[0x13a, 0x80]] },
  { era: "2300", name: "Robo’s home", where: "Geno Dome", done: [[0x13b, 0x10]] },
];
