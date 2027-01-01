# FINAL FANTASY TACTICS - The Ivalice Chronicles

[← All companions](../../README.md#the-companions)

Bottom-screen companion for the enhanced version on Steam (1004640).

**Status: 0.1.3. It ran on the Thor on 29 December 2026 and 1 January 2027**, in story battles, one with a boss, and in a random battle: names, portraits, turn order, health, the conditions seen and units that are down match the game, at about 60 frames a second. The levels, JP and open jobs in **Party** match the game's own job list. In the very first battle the game gives Ramza other levels and JP than your party has; **Party** shows your party's. Not seen on the Thor yet: spells charging, and hours of play in one go.

## Screenshots

<img src="docs/screenshots/both-screens.jpg" alt="Final Fantasy Tactics on both screens: a battle above, both sides with their health and the next turns below" width="480">

<img src="docs/screenshots/unit.jpg" alt="An enemy archer's level, HP, MP, speed, equipment and star sign" width="400">
<img src="docs/screenshots/party.jpg" alt="Ramza's job tree: a closed job tells what it needs, not what it is" width="400">

## What it shows

- **Battle:** both sides at a glance, with health and conditions, and above them the next turns and the spells about to land. Tap a unit for its level, MP, speed, equipment and star sign.
- **Party:** each character's job tree with levels and JP. As in the game, a closed job tells what it needs, not what it is.
- **Setup:** which parts work, and why one doesn't.

Names and portraits come from your own game's files and are read while you play. If that fails, the page shows job names and initials instead.

It is a companion, not a guide: it saves you opening menus, and never says whom to attack, what to learn or what comes next.

## Needs

- DroidDeck with bottom-screen companions.
- The game's build 1.5.2 (Steam build 24304444). On any other build it says so and reads nothing.

## Install

1. **Back up your save**: copy `steamapps/compatdata/1004640/pfx/drive_c/users/steamuser/Documents/My Games/FINAL FANTASY TACTICS - The Ivalice Chronicles` somewhere safe. If it is not there, search `compatdata/1004640` for `My Games`.
2. Run this in a terminal on the handheld (DroidDeck's desktop, or Termux), or on a computer with the handheld connected over adb:

   ```sh
   curl -fsSL https://github.com/srsholmes/droiddeck-mods/releases/latest/download/install.sh | sh -s -- fft
   ```

   No terminal? Download [fft.ddcompanion](https://github.com/srsholmes/droiddeck-mods/releases/latest/download/fft.ddcompanion) on the handheld.

3. Close the game. In DroidDeck, open **More > Companions**, scroll to the end and tap **Import** next to the file, or **Browse** to pick your download. Turn it on for FINAL FANTASY TACTICS. Your launch options stay as they are.
4. Start the game from Steam as always, choose the enhanced version and load a save.

To update, do steps 2 and 3 again.

`FFTDS.exe` starts the game, then reads it from outside. It can't write to the game or your saves, and it is no mod loader.

## Not in it yet

- The classic version of the game.
- Names in other languages: they are always English.

## If something fails

Open an issue with a picture of the Setup screen and `FFTDS/FFTDS.log` from the game's folder. Copy the log before the next start, which empties it.

## Undo

Close the game and turn the companion off in DroidDeck. The swap is undone and the `FFTDS` folder is deleted. If the folder is still in the game's folder, delete it by hand; no game file is in it.

## Working on it

`bun run check` here, `bunx vitest run mods/fft` from the root (the reader's tests need clang), and `game-src/build.sh` after a change to `game-src/` (needs mingw-w64). Sources and licences: [NOTICES.md](NOTICES.md).
