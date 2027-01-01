# Hollow Knight

[← All companions](../../README.md#the-companions)

A DroidDeck bottom-screen companion for the Steam version (app 367520). Not for Silksong.

**Status: it ran on the Thor on 29 December 2026** with game version 1.5.12620, at about 60 frames a second. Map, shade, line, your own marks and the Journal match the game. Masks, soul, Geo, charms, rooms, a death, a bench, lifeblood, the **Hints** switch and hiding parts of the game's own screen were tested with the version before this one. Loading a save can cost a few short hitches in its first seconds. On 1 January 2027 it ran on SteamOS for 24 minutes in one go, through ten areas in three sessions and with many changes of save, without slowing down; buying a charm shows its news line. In the Hive, place, rooms, masks, a death with its shade and a new Journal entry match the game. So do the Hive Knight, lost and then beaten, his Journal entry, and the charm behind him with its news line.

## Screenshots

<img src="docs/screenshots/both-screens.jpg" alt="Hollow Knight on both screens: the Forgotten Crossroads above, their map with a mark of your own below" width="480">

<img src="docs/screenshots/journal.jpg" alt="Hollow Knight on both screens: the Hunter's Journal below" width="480">

<img src="docs/screenshots/clean-screen.jpg" alt="Hollow Knight with masks, soul and Geo only on the bottom screen: nothing but the game itself above" width="480">

In the last picture, taken with an earlier version, masks, soul and Geo are only on the bottom screen. You choose that in Setup.

## What it shows

- **Map:** always open and following you, in the game's own drawings. Only what your own map shows. Masks, soul and Geo above it, your shade marked. Drag it, pinch it, or use the button to zoom out.
- **Your own marks:** zoomed in, hold a finger on the map to leave a quill, tap it to take it away. They are kept for each save slot, only on this screen, not in the game's map.
- **One line under the map:** a charm, mask shard or vessel fragment you just got, or where your shade is and what it holds. Tap it to go there.
- **Charms:** what you wear, your notches, what each charm you own does and whether it fits.
- **Found:** the grubs, mask shards, vessel fragments and charms you have found, by area.
- **Journal:** the creatures in your Hunter's Journal in the game's own words, and how many more it takes until the hunter's note. Nothing about who is missing.
- A small lit stone on a tab says that something in it is new.
- **Hints**, a switch that is off at the start, adds what the game keeps to itself: completion and totals, what is left in each area you have been to and where, dots for it on the map, what overcharming does, and tips such as a nail upgrade you can pay for.
- **Setup** (the wheel): the switches (Hints; follow only with Wayward Compass, the game's own rule) and how the connection is doing.
- **Where to show it**, in Setup: masks with soul, and Geo, can each be on both screens, only on top or only here. All start on both.

It changes nothing in your save, your achievements or the game's own files. If you choose it in Setup, it hides those parts of the game's own display while the companion is connected. They come back by themselves within 15 seconds when the page is gone. The dark edge of the screen at your last mask always stays, and so do the icons below the soul vessel, such as the Dream Nail's.

## Needs

- DroidDeck on a handheld with two screens, such as the AYN Thor.
- The Steam version of the game. Built against 1.5.12620; on another version a part that cannot be read turns itself off and the rest goes on.

## Install

1. Back up your save: copy `steamapps/compatdata/367520/pfx/drive_c/users/steamuser/AppData/LocalLow/Team Cherry/Hollow Knight` somewhere safe. The saves are `user1.dat` to `user4.dat`.
2. Run this in a terminal on the handheld (DroidDeck's desktop, or Termux), or on a computer with the handheld connected over adb:

   ```sh
   curl -fsSL https://github.com/srsholmes/droiddeck-mods/releases/latest/download/install.sh | sh -s -- hollow-knight
   ```

   No terminal? Download [hollow-knight.ddcompanion](https://github.com/srsholmes/droiddeck-mods/releases/latest/download/hollow-knight.ddcompanion) on the handheld.

3. In DroidDeck, open **More > Companions**, scroll to the end and tap **Import** next to the file, or **Browse** to pick your download. Turn it on for Hollow Knight.
4. Start the game and load a save. DroidDeck adds [BepInEx](https://github.com/BepInEx/BepInEx) 5.4.23.6, the mod loader, so the first start takes longer. The pictures are copied from your own game in the first moments of play.

To update, do steps 2 and 3 again.

## If something fails

Open an issue with `BepInEx/plugins/DroidDeckHollowKnight/companion.log` (ours, it reaches `3/3` when all is well) and `BepInEx/LogOutput.log` (the loader's), both in the game's folder.

## Undo

Turn the companion off in DroidDeck. That removes the mod and BepInEx. BepInEx may leave `BepInEx/config`, `BepInEx/cache` and `LogOutput.log`; they do nothing and can be deleted.

## Working on it

`bun run check` and `bun run pack` here build the page and the package. After changing C# code, run `game-src/build.sh`; it needs a .NET SDK, BepInEx and your own copy of the game's `Managed` folder. A test fails if the DLL does not match its source.

Licences: [NOTICES.md](NOTICES.md).
