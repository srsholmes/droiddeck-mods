# Chrono Trigger

Bottom-screen companion for the Steam version of Chrono Trigger (613830).

**Status: 0.1.2. 0.1.1 had its first run on the Thor on 2026-12-28; what 0.1.2 changed has only been tested on a Mac.** In that run, from a new game to the first fight, the place, era, chests, party, enemies and health matched the game, at the same frame rate as without it. Weaknesses, techs, later eras, bosses, saves from later in the story and long sessions are not tested yet. What to check first: [docs/device-test.md](docs/device-test.md).

## What it shows

- **Battle** opens by itself: the monster, what it is weak to, what heals it, and the best tech your party has learned and can pay for right now, alone and together. It follows barriers that change. Bosses with a trick have a short "Tip"; tips are our words, the rest is the game's data.
- **Journey:** the era and place, chests left here, places you left unfinished, and a warning before the story closes a place. "Where to next?" stays folded until you tap it. Once every era is open: the side stories.
- **Party:** the three in front, what each learns next, and what they can do together.
- **Link:** which parts work, and why one doesn't.

Spoilers are off. Enemy HP shows only when the game itself shows it. Both can be changed on the Link tab.

## Limits

- Sealed boxes are not counted as chests.
- Positions, maps and equipment are not read.
- Names from the game's files are English.

## Needs

- DroidDeck with bottom-screen companions.
- The game build of 2023-07-26. On any other build it says so and reads nothing.

## Install

1. **Back up your save**, see [docs/device-test.md](docs/device-test.md).
2. Close the game, add `chrono-trigger-0.1.2.ddcompanion` in DroidDeck and turn it on for the game.
3. Start the game from Steam as always.

`CTDS.exe` starts the game, then reads it from outside. It can't write to the game or your saves. Pictures and tables are copied from your own game into `CTDS/cache/` (about 17 MB); none are in the package.

## Undo

Close the game and turn the companion off in DroidDeck. The game starts directly again and the `CTDS` folder is deleted. If the folder is still in the game's folder, delete it by hand; no game file is in it.

## Working on it

`bun run check` here, and `game-src/build.sh` after a change to `game-src/` (needs mingw-w64). `scripts/game-files.sh <game folder>` fills the preview with your own copy's pictures, and `bun scripts/render.ts <folder>` makes pictures with them; never commit those. Plan: [docs/plan.md](docs/plan.md). Sources and licences: [NOTICES.md](NOTICES.md).
