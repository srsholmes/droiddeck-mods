# Hollow Knight: Silksong

[← All companions](../../README.md#the-companions)

A DroidDeck bottom-screen companion for the Steam version (app 1030300).

**Status: 0.1.0. It ran on the Thor on 29 December 2026** with game version 1.1.33502, at about 60 frames a second in the places looked at. Rooms, your place, the cocoon and your markers match the game's own map in the first three areas, also after a death and after loading a save again. Loading a save can cost a few short hitches in its first seconds. On 1 January 2027 the Windows version also ran on a SteamOS handheld: map, crest, tools, tasks and cocoon matched. The same day, with edited saves, one or two rooms in each of thirteen more areas matched too, as did every crest and a boss fight: masks, silk, two deaths and the cocoon. Not tested yet: playing through those areas, a won boss fight, long sessions.

## Screenshots

<img src="docs/screenshots/both-screens.jpg" alt="Silksong on both screens: Hornet on a bench above, the map around her with a pinned task below" width="480">

## What it shows

- **Map:** always open and following you, in the game's own drawings. Only what your own map shows, with your own markers. Masks, silk, rosaries and shell shards above it. Drag it, pinch it, or use the button to zoom out.
- **One line under the map:** a tool you just got, a task that moved on, where your cocoon is and what is in it, or the task you pinned. Tap it to go there.
- **Crest:** the crest you wear and what is in it, every tool you own, how many uses are left, and what each does.
- **Tasks:** what you have taken on and how far you are. Pin one to keep it under the map.
- A tab appears with the first thing in it, and a small lit stone on a tab says that something in it is new.
- **Setup** (the wheel): follow only with the Compass, the game's own rule, and how the connection is doing.
- **Where to show it**, in Setup: masks with silk, and the money, can each be on both screens, only on top or only here. All start on both.

It has no hints and shows nothing the game has not shown you. The map leaves out the game's own pins, such as benches.

It changes nothing in your save, your achievements or the game's own files. What you pin and what you have looked at stay on this page. If you choose it in Setup, it hides those parts of the game's own display while the companion is connected. They come back by themselves within 15 seconds when the page is gone.

## Needs

- DroidDeck on a handheld with two screens, such as the AYN Thor.
- The Steam version of the game. On another version a part that cannot be read turns itself off and the rest goes on.

## Install

1. Back up your save: copy `steamapps/compatdata/1030300/pfx/drive_c/users/steamuser/AppData/LocalLow/Team Cherry/Hollow Knight Silksong` somewhere safe. The saves are in the folder with a number inside it.
2. Run this in a terminal on the handheld (DroidDeck's desktop, or Termux), or on a computer with the handheld connected over adb:

   ```sh
   curl -fsSL https://github.com/srsholmes/droiddeck-mods/releases/latest/download/install.sh | sh -s -- silksong
   ```

   No terminal? Download [silksong.ddcompanion](https://github.com/srsholmes/droiddeck-mods/releases/latest/download/silksong.ddcompanion) on the handheld.

3. In DroidDeck, open **More > Companions**, scroll to the end and tap **Import** next to the file, or **Browse** to pick your download. Turn it on for Silksong.
4. Start the game and load a save. DroidDeck adds [BepInEx](https://github.com/BepInEx/BepInEx) 5.4.23.6, the mod loader, so the first start takes longer. The pictures are copied from your own game in the first moments of play.

To update, do steps 2 and 3 again.

## If something fails

Open an issue with `BepInEx/plugins/DroidDeckSilksong/companion.log` (ours, it reaches `3/3` when all is well) and `BepInEx/LogOutput.log` (the loader's), both in the game's folder.

## Undo

Turn the companion off in DroidDeck. That removes the mod and BepInEx. BepInEx may leave `BepInEx/config`, `BepInEx/cache` and `LogOutput.log`; they do nothing and can be deleted.

## Working on it

`bun run check` and `bun run pack` here build the page and the package. After changing C# code, run `game-src/build.sh`; it needs a .NET SDK, BepInEx and your own copy of the game's `Managed` folder. A test fails if the DLL does not match its source.

Licences: [NOTICES.md](NOTICES.md).
