# Final Fantasy VI

[← All companions](../../README.md#the-companions)

A bottom-screen companion for FINAL FANTASY VI Pixel Remaster (Steam 1173820).

**Status: 0.1.5. It ran on the Thor on 29 December 2026**: the map follows the party, a fight shows the party's HP as it changes and, with **Hints** on, the enemies' HP and weaknesses, and the game keeps 59 frames a second. On 1 January 2027 also a chest, a boss in two parts (Ymir), and Magitek armour; stealing and an esper's lessons with an edited save. Not tried in the game: an esper's progress after a fight, long sessions.

## Screenshots

<img src="docs/screenshots/both-screens.jpg" alt="Final Fantasy VI on both screens: Narshe above, the room and its chests below, with Hints on" width="480">

The first picture shows what the page tells with **Hints** on.

<img src="docs/screenshots/fight.jpg" alt="A fight against two guards: the party's HP and MP, with Hints off" width="400">
<img src="docs/screenshots/magic.jpg" alt="The spells each of the party knows" width="400">

## What it shows

- **Map**: the part of the room around the party, about what the game itself shows, with the chests you have opened, and the party's HP.
- **Fight** (comes up by itself): who you are fighting, and the party's HP and MP. With a boss it names only the first enemy, because others may not have appeared yet.
- **Magic**: what each member's esper teaches, how far along it is and how much Magic AP is left; without an esper, the spells learned.
- **Setup** (top right of the map and of a fight): the Hints switch.

**Hints** are off until you turn them on, in Setup or by tapping "Hints are off". The choice is remembered. They add:

- **Map**: chests that are still shut glow, arrows show the exits, and a tap shows the whole room. It counts what is left in the room and in the whole place, and warns before a place closes for good.
- **Fight**: the enemy's HP and weaknesses, the strongest attack that hits a weakness and that somebody has the MP and the command for (it does not know about Silence and the like, or relics that make spells cheaper), and what can be stolen. Some bosses have a short tip behind a tap; the tips are our opinion, the rest is game data.
- **Magic**: who is closest to learning a spell.

It only reads. It changes nothing in the game, the save or the settings, and sends nothing anywhere except to DroidDeck on the same device.

## A cleaner game screen

The game can hide its own small map: press Start (Menu) on the map. It is "Mini-map On/Off" in **Configuration > Gamepad Settings > Gamepad Controls**. The map on this page stays.

## Needs

- DroidDeck on the AYN Thor.
- The Steam version of FINAL FANTASY VI Pixel Remaster. The page is in English only: it takes names from the game's English text file.
- No mod loader. Another mod that also needs `version.dll` cannot be used together with this one.

## Install

1. Back up your save: copy `steamapps/compatdata/1173820/pfx/drive_c/users/steamuser/Documents/My Games/FINAL FANTASY VI PR/Steam` somewhere safe. This path has not been checked on the Thor.
2. Run this in a terminal on the handheld (DroidDeck's desktop, or Termux), or on a computer with the handheld connected over adb:

   ```sh
   curl -fsSL https://github.com/srsholmes/droiddeck-mods/releases/latest/download/install.sh | sh -s -- ff6
   ```

   No terminal? Download [ff6.ddcompanion](https://github.com/srsholmes/droiddeck-mods/releases/latest/download/ff6.ddcompanion) on the handheld.

3. In DroidDeck, open **More > Companions**, scroll to the end and tap **Import** next to the file, or **Browse** to pick your download. Turn it on for the game.
4. Start the game and load a save.

To update, do steps 2 and 3 again.

It puts `version.dll` and `ff6-companion.log` in the game's folder and sets `WINEDLLOVERRIDES=version=n,b`.

## If something fails

Open an issue with a picture of the page and `ff6-companion.log` from the game's folder. Copy the log before the next start, which empties it. An empty log means the game did not load `version.dll`.

## Undo

Turn the companion off in DroidDeck. That removes both files and the setting; nothing stays behind. If the game does not start at all, delete `version.dll` from its folder by hand.

## How it works

`version.dll` is a small library written for this companion ([game-src/](game-src)). The game loads it because Windows games look for that system library in their own folder first; it hands every real call on to the real one. It then reads the running game twice a second between two frames, through the functions the game's engine exports, and looks everything up by name. If a name is missing, that one detail is missing on the page. If the game closes within 20 seconds three times in a row, or reading keeps failing or cannot start, it stops reading and the page says so.

Names, maps, portraits, enemies and backdrops are read by the page from your own copy of the game ([src/art/](src/art)). None of them are in this repository or in the package.

## Working on it

```
bun run check              # in this folder
bunx vitest run mods/ff6   # from the root: also runs game-src/reader.c against a made-up game (needs cc)
game-src/build.sh          # after changing game-src: needs llvm-mingw
```

The check runs without the game: `scripts/stand-in.ts` first writes made-up game files (invented names, rooms and pictures) into the git-ignored
`game-files/`, and the fixtures ask for those. `map-no-game-files` shows the page when the files can't be read. The pictures land in `dist/shots/`.

For the real look, put your game's bundles (or links to them) in `game-files/FINAL FANTASY VI_Data/StreamingAssets/aa/StandaloneWindows64/` and run
`bun scripts/render.ts <output folder>`. The made-up files lie beside them without harm. Those pictures contain the game's art: do not commit them.

Licences: [NOTICES.md](NOTICES.md).
