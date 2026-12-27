/**
 * Painted portraits the game's X-2 half has of fiends that are in X too: number of the monster in X's tables ->
 * number of the picture (mface_NNN) in FFX2_Data.vbf. Our own list, made by looking at the pictures; X-2 keeps X's
 * order within each family. Fiends we could not match for certain are left out and get the game's general picture.
 */
export const FIEND_PICTURE: Readonly<Record<number, number>> = {
  1: 1, // Raldo
  235: 1, // Raldo
  2: 2, // Bunyip
  236: 2, // Bunyip
  3: 3, // Murussu
  4: 4, // Mafdet
  246: 4, // Swamp Mafdet
  5: 5, // Shred
  6: 7, // Gandarewa
  7: 8, // Aerouge
  8: 9, // Imp
  9: 11, // Dingo
  231: 11, // Dingo
  10: 12, // Mi'ihen Fang
  11: 13, // Garm
  12: 14, // Snow Wolf
  13: 15, // Sand Wolf
  14: 16, // Skoll
  15: 17, // Bandersnatch
  16: 18, // Water Flan
  232: 18, // Water Flan
  241: 18, // Aqua Flan
  17: 19, // Thunder Flan
  18: 20, // Snow Flan
  19: 21, // Ice Flan
  20: 22, // Flame Flan
  21: 23, // Dark Flan
  22: 24, // Dinonix
  23: 25, // Ipiria
  24: 26, // Raptor
  25: 27, // Melusine
  26: 28, // Iguion
  245: 28, // Cave Iguion
  27: 29, // Yowie
  28: 30, // Condor
  233: 30, // Condor
  29: 31, // Simurgh
  30: 32, // Alcyone
  31: 33, // Killer Bee
  32: 34, // Bite Bug
  33: 35, // Wasp
  34: 36, // Nebiros
  35: 38, // Floating Eye
  36: 39, // Buer
  37: 40, // Evil Eye
  225: 40, // Evil Eye
  38: 41, // Ahriman
  39: 42, // Ragora
  234: 42, // Ragora
  40: 43, // Grat
  48: 48, // Defender
  49: 49, // Defender Z
  55: 55, // Dual Horn
  228: 55, // Dual Horn
  320: 55, // Dual Horn
  56: 56, // Valaha
  57: 57, // Grendel
  59: 58, // Vouivre
  151: 58, // Vouivre
  60: 59, // Lamashtu
  61: 60, // Kusariqqu
  62: 61, // Mushussu
  63: 62, // Nidhogg
  64: 63, // Malboro
  332: 63, // Malboro
  65: 64, // Great Malboro
  66: 65, // Ogre
  67: 66, // Bashura
  333: 66, // Bashura
  77: 68, // Yellow Element
  78: 69, // White Element
  79: 70, // Red Element
  80: 71, // Gold Element
  81: 72, // Blue Element
  82: 73, // Dark Element
  83: 74, // Black Element
  84: 75, // Epaaj
  85: 78, // Behemoth
  86: 79, // Behemoth King
  87: 80, // Chimera
  227: 80, // Chimera
  326: 80, // Chimera
  88: 81, // Chimera Brain
  89: 82, // Coeurl
  90: 83, // Master Coeurl
  95: 96, // Demonolith
  185: 98, // Basilisk
  322: 98, // Basilisk
  186: 99, // Anacondaur
  187: 101, // Adamantoise
  188: 103, // Varuna
  189: 106, // Ochu
  323: 106, // Ochu
  190: 107, // Mandragora
  191: 109, // YAT-99
  192: 110, // YAT-97
  193: 111, // Bomb
  226: 111, // Bomb
  319: 111, // Bomb
  194: 112, // Grenade
  218: 113, // Puroboros
  207: 116, // Qactuar
  328: 116, // Qactuar
  208: 116, // Cactuar
  314: 117, // Cactuar King
  210: 118, // Barbatos
  214: 120, // Funguar
  215: 121, // Thorn
  216: 122, // Exoray
  223: 127, // Tonberry
  224: 128, // Master Tonberry
  124: 182, // Seymour
};
