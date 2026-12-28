# Chrono Trigger

Bottom-screen companion for the Steam version of Chrono Trigger (613830).

**Status: 0.1.4. 0.1.1 had its first run on the Thor on 2026-12-28; what 0.1.2 to 0.1.4 changed has only been tested on a Mac.** New in 0.1.4: going back to the title clears the last save from the screen, boss fights with several parts show the part to hit, and Party gives less away. In the run of 0.1.1, from a new game to the first fight, the place, era, chests, party, enemies and health matched the game, at the same frame rate as without it. Weaknesses, techs, later eras, bosses, saves from later in the story and long sessions are not tested yet.

## Screenshots

<img src="docs/screenshots/both-screens.jpg" alt="Chrono Trigger on both screens: a fight above, the enemies and the advice below" width="480">

<img src="docs/screenshots/journey.jpg" alt="Truce in 1000 A.D., with the chests left" width="400">
<img src="docs/screenshots/party.jpg" alt="Crono, his health and his next tech" width="400">

## What it shows

- **Battle** opens by itself: the monster, what it is weak to, what heals it, and the best tech your party has learned and can pay for right now, alone and together. It follows barriers that change. Bosses with a trick have a short "Tip"; tips are our words, the rest is the game's data.
- **Journey:** the era and place, chests left here, places you left unfinished, and a warning before the story closes a place. "Where to next?" stays folded until you tap it. Once every era is open: the side stories.
- **Party:** the three in front, what each learns next, and what they can do together.
- **Setup:** which parts work, and why one doesn't.

Spoilers are off. Enemy HP shows only when the game itself shows it. Both can be changed on the Setup tab.

## Limits

- Sealed boxes are not counted as chests.
- Positions, maps and equipment are not read.
- Names from the game's files are English.

## Needs

- DroidDeck with bottom-screen companions.
- The game build of 2023-07-26. On any other build it says so and reads nothing.

## Install

1. **Back up your save**: copy `steamapps/compatdata/613830/pfx/drive_c/users/steamuser/Documents/My Games/Chrono Trigger` somewhere safe. If it is not there, search for `save_00.bin`.
2. Run this in a terminal on the handheld (DroidDeck's desktop, or Termux), or on a computer with the handheld connected over adb:

   ```sh
   curl -fsSL https://github.com/srsholmes/droiddeck-mods/releases/latest/download/install.sh | sh -s -- chrono-trigger
   ```

   No terminal? Download [chrono-trigger.ddcompanion](https://github.com/srsholmes/droiddeck-mods/releases/latest/download/chrono-trigger.ddcompanion) on the handheld.

3. Close the game. In DroidDeck, open **More > Companions**, scroll to the end and tap **Import** next to the file, or **Browse** to pick your download. Turn it on for Chrono Trigger.
4. Start the game from Steam as always and load a save.

To update, do steps 2 and 3 again.

`CTDS.exe` starts the game, then reads it from outside. It can't write to the game or your saves. Pictures and tables are copied from your own game into `CTDS/cache/` (about 17 MB); none are in the package.

## If something fails

Open an issue with a picture of the Setup screen and `CTDS/CTDS.log` from the game's folder. Copy the log before the next start, which empties it.

## Undo

Close the game and turn the companion off in DroidDeck. The game starts directly again and the `CTDS` folder is deleted. If the folder is still in the game's folder, delete it by hand; no game file is in it.

## Working on it

`bun run check` here, and `game-src/build.sh` after a change to `game-src/` (needs mingw-w64). `scripts/game-files.sh <game folder>` fills the preview with your own copy's pictures, and `bun scripts/render.ts <folder>` makes pictures with them; never commit those. Sources and licences: [NOTICES.md](NOTICES.md).
