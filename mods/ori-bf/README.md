# Ori and the Blind Forest

[← All companions](../../README.md#the-companions)

Bottom-screen companion for the Steam version of Ori and the Blind Forest: Definitive Edition (387290).

**Status: 0.1.0 ran on the Thor on 29 December 2026.** It connected on the first start, about 12 seconds after a save loaded, and copied the game's map pictures. Map, Ori's place, area, objective, completion, life, energy, skills and spirit light matched the game, the Hints switch worked both ways, and the game held 58 frames a second with and without the page. **Show the rest** keeps the rooms in view with the icons on them. On 1 January 2027 it was tested further on a PC with SteamOS, from edited copies of a save: all eleven areas are recognised, walking over five borders between areas switches the page each time, another save loaded in the same session is shown correctly, and found things are counted at once. The numbers of **Hints** match the game's own data in Sorrow Pass. 27 minutes over five saves ran without a part turning off; the slowest update took 28 ms. Not tried in the game: playing the story from start to end.

## Screenshots

<img src="docs/screenshots/both-screens.jpg" alt="Ori and the Blind Forest on both screens: the Ginso Tree above, its open map with Ori below" width="480">

<img src="docs/screenshots/ori.jpg" alt="Ori's page: level, cells, skills, and how much is done" width="400">

## What it shows

- **Map:** the game's own painted map, always open. It follows Ori through all areas; drag and pinch to look around. You see the rooms your map has uncovered, the soul link, lit spirit wells, and the line the game's map says about where the story goes on.
- **On your map:** life, energy and ability cells, keystones, map stones and spirit light that your own map shows in this area and you have not taken yet, as numbers. Tap one and its places light up.
- **Skills:** the three branches of the skill tree, your points, and what a tapped skill does, costs and needs, in the game's own words.
- **Ori:** level, cells and stones, what Ori has learned, story items found, completion, wells, deaths and time.
- **Setup** (the wheel on Ori's page): the Hints switch, how far the link got, versions, what could not be read, and the log file.

**Hints** are off until you turn them on in **Setup**, and the choice is kept. They add what you have not found:

- the numbers count everything left in the area, also what your map does not show yet
- after tapping a kind, **Show the rest** shows those places too, the nearest first; drag or pinch to see the ones further away
- it says when nothing is left in the area

The totals on Ori's page (such as 12 life cells) are there without hints: the game's own inventory shows them.

It only reads. Saves, achievements and the game's own files are never changed, and it gives no advice.

## Needs

- DroidDeck on a handheld with two screens, such as the AYN Thor.
- The Steam version of the Definitive Edition. Made for build 1096284; on another build a part that can't be read turns itself off and the rest goes on. The older game without "Definitive Edition" (261570) is not supported.
- About 25 MB in the game's folder for copies of its map pictures.

## Install

1. Back up your saves: the folder `Ori and the Blind Forest DE` in `users/<name>/AppData/Local` of the game's Windows drive (`drive_c`).
2. Run this in a terminal on the handheld (DroidDeck's desktop, or Termux), or on a computer with the handheld connected over adb:

   ```sh
   curl -fsSL https://github.com/srsholmes/droiddeck-mods/releases/latest/download/install.sh | sh -s -- ori-bf
   ```

   No terminal? Download [ori-bf.ddcompanion](https://github.com/srsholmes/droiddeck-mods/releases/latest/download/ori-bf.ddcompanion) on the handheld.

3. In DroidDeck, open **More > Companions**, scroll to the end and tap **Import** next to the file, or **Browse** to pick your download. Turn it on for Ori and the Blind Forest.
4. Start the game and load a save. DroidDeck adds [BepInEx](https://github.com/BepInEx/BepInEx) 5.4.23.6, the mod loader, so the first start takes longer. The map is drawn as plain shapes until the game's pictures are copied, which happens once.

To update, do steps 2 and 3 again.

## If something fails

- **The game stays black:** close it, turn the companion off, and check that it starts again.
- **The page keeps waiting:** send a picture of the Setup screen, and from the game's folder `ori-bf-companion/companion.log` and `BepInEx/LogOutput.log`. If the first is empty, the mod loader did not start.

## Undo

Turn the companion off in DroidDeck. That removes the mod, the copied pictures and BepInEx. BepInEx may leave `BepInEx/config`, `BepInEx/cache` and `LogOutput.log`; they do nothing and can be deleted.

## Working on it

`bun run check` and `bun run pack` here build the page and the package. After changing C# code, run `game-src/build.sh`; it needs a .NET SDK, BepInEx and your own copy of the game's `oriDE_Data` folder. A test fails if the DLL does not match its source.

`bun scripts/fixtures.ts` writes the made-up situations in `fixtures/`. To see the page with the game's real art, let the tests of the game side write the picture files, then render:

```sh
dotnet run --project game-src/tests -- <oriDE_Data> game-files/ori-bf-companion   # from an existing folder
bun scripts/render.ts
```

`game-files/` is git-ignored. Rooms, names and texts in the repo are invented; please keep it that way.

Licences: [NOTICES.md](NOTICES.md).
