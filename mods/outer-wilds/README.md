# Outer Wilds

A DroidDeck bottom-screen companion for the Steam version (app 753640), with or without Echoes of the Eye.

**Status: 0.1.1 ran on the Thor on 2026-12-28; 0.1.2 and 0.1.3 have not yet.** New in 0.1.3: a ship that is gone is shown as lost, two moons that were missing are on the live map, suit and ship go on when the log cannot be read, and the clock no longer jumps back. With 0.1.1 and an existing save, log, planets, ship and suit were read and the save was unchanged. Walking and flying, damage and repair, dying, switching profiles and card photos are not tested yet.

## Screenshots

<img src="docs/screenshots/both-screens.jpg" alt="Outer Wilds on both screens: the game above, where the planets are now below" width="480">

<img src="docs/screenshots/log.jpg" alt="The ship log as a rumour map" width="400">
<img src="docs/screenshots/ship.jpg" alt="The ship: damage, oxygen and fuel" width="400">

## What it shows

- **Log:** your ship log, always open. As the rumour map, by planet, or as **loose ends**: places you have heard of but never visited, and places the game marks as unfinished. Tap a card for its photo and your notes.
- **Planets:** where the planets your log knows are right now, with you and your ship.
- **Ship:** what is broken, and what is left in the tanks and in your suit.
- **Setup:** one switch, the time since you woke up (off until you want it), and how the connection is doing.

**No spoilers.** It shows what your own ship log shows, and nothing else. It never says that something is missing, not even how many. The mod filters inside the game, so nothing undiscovered reaches the page or the disk. If several people play on one device, each with a profile, the folder with copied photos holds those of all of them; the page only gets the ones of the profile being played.

One thing is easier than in the game: you can read the log away from the ship.

It only reads. Saves, achievements and the game's own files are never changed.

## Needs

- DroidDeck on a handheld with two screens, such as the AYN Thor.
- The Steam version of the game. Built against 1.1.16.1372; on another version a part that cannot be read turns itself off and the rest goes on.

## Install

1. Back up your save: copy the whole folder `steamapps/compatdata/753640/pfx/drive_c/users/steamuser/AppData/LocalLow/Mobius Digital/Outer Wilds` somewhere safe. This path has not been checked on the Thor.
2. Run this in a terminal on the handheld (DroidDeck's desktop, or Termux), or on a computer with the handheld connected over adb:

   ```sh
   curl -fsSL https://github.com/srsholmes/droiddeck-mods/releases/latest/download/install.sh | sh -s -- outer-wilds
   ```

   No terminal? Download [outer-wilds.ddcompanion](https://github.com/srsholmes/droiddeck-mods/releases/latest/download/outer-wilds.ddcompanion) on the handheld.

3. In DroidDeck, open **More > Companions**, scroll to the end and tap **Import** next to the file, or **Browse** to pick your download. Turn it on for Outer Wilds.
4. Start the game and load an expedition. DroidDeck adds [BepInEx](https://github.com/BepInEx/BepInEx) 5.4.23.6, the mod loader, so the first start takes longer. Photos and planets appear one by one: they are copied from your own game as you play.

To update, do steps 2 and 3 again.

Already playing with mods from the Outer Wilds Mod Manager? Those use another loader, OWML. Both together were not tested.

## If something fails

Open an issue with `BepInEx/plugins/DroidDeckOuterWilds/companion.log` (ours, it reaches `3/3` when all is well) and `BepInEx/LogOutput.log` (the loader's), both in the game's folder. If neither changes after a start, look for `winhttp.dll` next to `OuterWilds.exe`: without it the loader was never installed.

## Undo

Turn the companion off in DroidDeck. That removes the mod, the copied pictures and BepInEx. BepInEx may leave `BepInEx/config`, `BepInEx/cache` and `LogOutput.log`; they do nothing and can be deleted.

## Working on it

`bun run check` and `bun run pack` here build the page and the package. After changing C# code, run `game-src/build.sh`; it needs a .NET SDK, BepInEx and your own copy of the game's `Managed` folder. A test fails if the DLL does not match its source.

Tests, fixtures and pictures in this folder use invented places. Please keep it that way. Only `game-src/plugin/HiddenPlaces.cs` names something a player should find out alone.

Licences: [NOTICES.md](NOTICES.md).
