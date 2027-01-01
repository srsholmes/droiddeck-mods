# Cult of the Lamb

[← All companions](../../README.md#the-companions)

![Cult of the Lamb on the top screen, with a follower cutting down a tree; below it the companion with that follower's portrait, needs, job and traits](docs/screenshots/both-screens.jpg)

A DroidDeck bottom-screen companion for the Steam version (app 1313140), with or without the Woolhaven expansion.

**Status: 0.1.0 ran on the Thor on 31 December 2026** with game 1.5.26.1060 (Steam). The cult, the stores, a follower with needs, job and traits, the crusade page opening by itself, the hearts, the weapon and going back to the title were the same as in the game. On a Windows PC, on 1 January 2027, a flock of 32, tarot cards and their texts, the crusade's map from stop to stop, and winter matched the game too. Known: an injured follower's Health bar stays full, because it only counts illness. Not tried yet: two players, and the places of the Woolhaven expansion. On 1 January 2027 the fixed build ran on the Thor on a first-day save: the cult, the stores and the crusade page matched the game. It ran at 52 to 56 frames a second on a hot device, and no faster at the same spot with the companion off. Not seen there: the pictures of the tarot cards, half hearts and the signs on the crusade's map.

## What it shows

- **Cult:** the day, the faith, food and health of your cult (and warmth in winter), the followers who need you now, how many beds there are, and what is in your stores.
- **Flock:** every follower with their portrait, what they are doing and what troubles them, the worst first. Tap one for their food, rest, health, loyalty and traits.
- **Crusade:** your hearts, fervour, weapon, curse, relic and tarot cards, for both players when two play, and the map of the crusade, always open. The page turns to it when a crusade starts and back when you come home.
- **Setup:** one switch, for that turning, and how the connection is doing.

**No spoilers.** A place with a question mark on the game's map has one here too; what it hides never leaves the game. The page gives no advice.

It only reads. Saves, achievements and the game's own files are never changed.

## Needs

- DroidDeck on a handheld with two screens, such as the AYN Thor.
- The Steam version of the game. A part that cannot be read on your version turns itself off and the rest goes on.

## Install

1. Back up your save: copy the whole folder `steamapps/compatdata/1313140/pfx/drive_c/users/steamuser/AppData/LocalLow/Massive Monster/Cult Of The Lamb/saves` somewhere safe.
2. Run this in a terminal on the handheld (DroidDeck's desktop, or Termux), or on a computer with the handheld connected over adb:

   ```sh
   curl -fsSL https://github.com/srsholmes/droiddeck-mods/releases/latest/download/install.sh | sh -s -- cult-of-the-lamb
   ```

   No terminal? Download [cult-of-the-lamb.ddcompanion](https://github.com/srsholmes/droiddeck-mods/releases/latest/download/cult-of-the-lamb.ddcompanion) on the handheld.

3. In DroidDeck, open **More > Companions**, scroll to the end and tap **Import** next to the file, or **Browse** to pick your download. Turn it on for Cult of the Lamb.
4. Start the game and load a save. DroidDeck adds [BepInEx](https://github.com/BepInEx/BepInEx) 5.4.23.6, the mod loader, so the first start takes longer. Pictures appear one by one: they are copied from your own game as you play. There is room for 120 at a time; what does not fit shows a drawing or its name.

To update, do steps 2 and 3 again.

## If something fails

Open an issue with `BepInEx/plugins/DroidDeckCultOfTheLamb/companion.log` (ours, it reaches `3/3` when all is well) and `BepInEx/LogOutput.log` (the loader's), both in the game's folder. If neither changes after a start, look for `winhttp.dll` next to `Cult Of The Lamb.exe`: without it the loader was never installed.

## Undo

Turn the companion off in DroidDeck. That removes the mod, the copied pictures and BepInEx. BepInEx may leave `BepInEx/config`, `BepInEx/cache` and `LogOutput.log`; they do nothing and can be deleted.

## Working on it

`bun run check` and `bun run pack` here build the page and the package. After changing C# code, run `game-src/build.sh`; it needs a .NET SDK, BepInEx and your own copy of the game's `Managed` folder. A test fails if the DLL does not match its source.

Fixtures use invented names and texts. Please keep it that way.

Licences: [NOTICES.md](NOTICES.md).
