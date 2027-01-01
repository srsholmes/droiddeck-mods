# DREDGE

[← All companions](../../README.md#the-companions)

Bottom-screen companion for the Steam version of DREDGE (1562430).

**Status: 0.1.0 ran on the Thor on 29 December 2026.** In a new game it connected on the first start, copied the game's pictures in seconds and held 59 frames a second. Hour, money, hull, the boat on the chart, the hold and the pursuits matched the game. The Fish page and the day match too, and the **Hints** switch works both ways. On 1 January 2027, on a SteamOS handheld with ten caught fish in an edited copy of a save, **These waters** picked the right ones in the Marrows and in Gale Cliffs, also after a second save was loaded. Not tried in the game: night and panic, damage, docks, selling, long sessions. On 1 January 2027 the fixed build ran on the Thor: by night, in an edited copy of a save, the panic eye went from green to orange together with the game's, and the clock, the place, the money, the day and the hull matched, at 59 to 60 frames a second sailing. The eye's other colours were not seen.

## Screenshots

<img src="docs/screenshots/both-screens.jpg" alt="DREDGE on both screens: the boat at sea above, the open chart below" width="480">

<img src="docs/screenshots/fish.jpg" alt="The fish book: a cod, where and when it bites, how many you caught and the largest" width="400">
<img src="docs/screenshots/hold.jpg" alt="The hold with a cod, the rod and the engine in it" width="400">

## What it shows

- **Always:** the hour and the day, the eye that shows panic, the hull with its broken planks, your money and where you are.
- **Chart:** the game's own chart, always open, with your boat on it. Your stamps, crab pots, the game's red crosses and the fishing spots you marked with the spyglass. Drag it, or press the brass knobs.
- **Hold:** the hold and the net as they are packed, and what the catch is worth. Tap an item to read its tag. A price you have not seen yet stays unknown.
- **Pursuits:** the journal in the game's words, the book you are reading and your research parts.
- **Fish:** a page for each fish you have caught.
- **Setup:** the switches (Hints, and one that takes your boat off the chart), how far the link got, versions, and the log file.

It shows what the game's own windows would show you now, and gives no advice. Prices are only of things you have sold before. Places you have not visited, fish you have not caught and what comes next in the story are not there, and nothing says how many are missing.

**Hints** are off until you turn them on in **Setup**, and the choice is kept. They add one thing the game does not do for you: a button on the **Fish** page, **These waters**, that picks out the fish you have caught that live where your boat is now. Fish you have not caught stay out of it.

It only reads. Saves, achievements and the game's own files are never changed.

## Needs

- DroidDeck on the AYN Thor.
- The Steam version of DREDGE. Built against Steam build 20206241; on another version, a part that cannot be read turns itself off and the rest goes on.
- No [Winch](https://github.com/DREDGE-Mods/Winch) in the same game folder. Both start through a file called `winhttp.dll`, and only one of them can have it.

## Install

1. Back up your saves. Copy the whole folder `AppData/LocalLow/Black Salt Games/DREDGE` of the Windows user in the game's prefix. On DroidDeck that should be `~/.local/share/Steam/steamapps/compatdata/1562430/pfx/drive_c/users/steamuser/AppData/LocalLow/Black Salt Games/DREDGE`.
2. Run this in a terminal on the handheld (DroidDeck's desktop, or Termux), or on a computer with the handheld connected over adb:

   ```sh
   curl -fsSL https://github.com/srsholmes/droiddeck-mods/releases/latest/download/install.sh | sh -s -- dredge
   ```

   No terminal? Download [dredge.ddcompanion](https://github.com/srsholmes/droiddeck-mods/releases/latest/download/dredge.ddcompanion) on the handheld.

3. In DroidDeck, open **More > Companions**, scroll to the end and tap **Import** next to the file, or **Browse** to pick your download. Turn it on for DREDGE.
4. Start the game and load a save. DroidDeck adds [BepInEx](https://github.com/BepInEx/BepInEx) 5.4.23.6 for 32-bit games, the mod loader, so the first start takes longer. The pictures are copied from your own game in the first minutes of play; until then the page draws simple shapes.

To update, do steps 2 and 3 again.

## If something fails

The game should go on normally without the companion. Open an issue with a picture of the Setup screen and the file `BepInEx/plugins/DroidDeckDredge/companion.log` from the game's folder. If that file is empty, the mod loader did not start: send `BepInEx/LogOutput.log` instead, if there is one.

## Undo

Turn the companion off in DroidDeck. That removes the mod and BepInEx. BepInEx may leave `BepInEx/config`, `BepInEx/cache` and `LogOutput.log` in the game's folder; they do nothing and can be deleted.

## Working on it

`bun run check` and `bun run pack` here build the page and the package. After changing C# code, run `game-src/build.sh`; it needs a .NET SDK (`DOTNET`), BepInEx's `core` folder (`BEPINEX`) and your own copy of the game's `Managed` folder (`DREDGE_MANAGED`). A test fails if the DLL does not match its source.

Licences: [NOTICES.md](NOTICES.md).
