# BioShock 2 Remastered

[← All companions](../../README.md#the-companions)

Bottom-screen companion for the Steam version of BioShock 2 Remastered (409720).

**Status: 0.1.0, tested on the Thor.** In the first level: starting the game through it, the map, goals, health, EVE, dollars, first aid kits, EVE hypos, the drill and a plasmid, saving, loading and dying. In a later level, with edited copies of a save: the map, goals with their parts, dollars, ADAM, the Rivet Gun, Machine Gun, Shotgun, Speargun and Hack Tool with their ammunition, and plasmids and tonics, each next to the game's own screens. The launcher, the research camera and weapon upgrades were only checked against the game's own files and a made-up game.

## Screenshots

<img src="docs/screenshots/both-screens.jpg" alt="BioShock 2 Remastered on both screens: the game above, the map and goals below" width="480">

<img src="docs/screenshots/weapons.jpg" alt="Weapons: the drill in your hand and its fuel" width="400">
<img src="docs/screenshots/genes.jpg" alt="Genes: Electro Bolt in the first plasmid slot, what it does, and the free slots" width="400">

## What it shows

- **Map:** the rooms you have been in, the one you are in lit up, floor by floor. Beside it your goals, as the game words them.
- **Weapons:** the weapon in your hand with all its ammunition and upgrades, and your other weapons. Tap one to see it large; tap ammunition for what the game says about it.
- **Genes:** your plasmids and tonics, those in use and those you own, and free slots. Tap one for what it does.
- **Setup:** which parts work, and why one doesn't.
- Always below: health, EVE, first aid kits, EVE hypos, dollars and ADAM.

**Hints** are off until you turn them on, on the Setup tab. They add the game's own hint for each goal, and how many places of a level and kinds of ammunition you have not found yet. Only the number, never which or where.

It only reads. Saves, settings, achievements and the game's own files are never changed.

## Limits

- Only the main story. In Minerva's Den and the Protector Trials it says so and shows nothing.
- Which kinds of ammunition you have had is remembered by the page, for all saves together, until you begin a new game. In an older save it may name a kind you only found in a later one.
- What you wear is set in the game; the page cannot change it.

## Needs

- DroidDeck on the AYN Thor.
- The Steam version of the game, build of December 2026. On any other it says so and reads nothing.

## Install

1. **Back up your save**: the folder `Documents/BioshockHD/BioShock2/SaveGames` of the game's Windows user. In Steam's own folder that is under `steamapps/compatdata/409720/pfx/drive_c/users/steamuser`. Copy it somewhere safe.
2. Run this in a terminal on the handheld (DroidDeck's desktop, or Termux), or on a computer with the handheld connected over adb:

   ```sh
   curl -fsSL https://github.com/srsholmes/droiddeck-mods/releases/latest/download/install.sh | sh -s -- bioshock-2
   ```

   No terminal? Download [bioshock-2.ddcompanion](https://github.com/srsholmes/droiddeck-mods/releases/latest/download/bioshock-2.ddcompanion) on the handheld.

3. Close the game. In DroidDeck, open **More > Companions**, scroll to the end and tap **Import** next to the file, or **Browse** to pick your download. Turn it on for BioShock 2 Remastered.
4. Start the game from Steam as always and load a save. If the game says the video card does not meet the minimum requirements, choose **Yes**. It ran at 60 frames a second on the Thor.

To update, do steps 2 and 3 again.

`BIO2DS.exe` starts the game, then reads it from outside. It opens the game for reading only.

## If something fails

Open an issue with a picture of the Setup screen and `Build/Final/BIO2DS/BIO2DS.log` from the game's folder. Copy the log before the next start, which empties it.

## Undo

Close the game and turn the companion off in DroidDeck. The game starts directly again and the folder `Build/Final/BIO2DS` is deleted. If it is still there, delete it by hand; no game file is in it.

## Working on it

`bun run check` and `bun run pack` here build the page and the package. After a change to `game-src/`, run `game-src/build.sh` (needs mingw-w64). For a preview with the game's pictures, put your own copy's `sharedlibrary.swf`, `fonts.swf` and `maps_*.swf` in `game-files/ContentBaked/pc/FlashMovies/`; never commit them.

Licences: [NOTICES.md](NOTICES.md).
