# Grand Theft Auto: San Andreas - The Definitive Edition

Bottom-screen companion for the Steam version (1547000).

**Status: 0.1.2, not yet run on the Thor.** New in it: the bars for health and armour end at the most you can have, and tags are counted within seconds of loading a save, mission contacts are hidden during a mission, and the way to the spray shop is shown only with Hints on. 0.1.0 ran there on 2026-12-28: the Rockstar launcher accepted the helper; place, direction, money, clock and health were those of the game; map and pictures were read; 30 fps. Not seen there yet: missions, driving, buildings, wanted stars, waypoints and long sessions.

## Screenshots

<img src="docs/screenshots/both-screens.jpg" alt="Grand Theft Auto: San Andreas - The Definitive Edition on both screens: Grove Street above, the map below" width="480">

<img src="docs/screenshots/status.jpg" alt="Money, health, armour and weapon" width="400">
<img src="docs/screenshots/hunt.jpg" alt="Tags, snapshots, horseshoes and oysters left" width="400">

## What it shows

- **Map:** the whole of San Andreas with you on it, the game's own markers, and one place to go with its distance: your waypoint, or the mission's marker. Mission contacts are hidden during a mission, as in the game.
- **Status:** money, health, armour, wanted level, time, and every weapon with its bullets.
- **Hunt:** how many tags, snapshots, horseshoes and oysters are left. Their places stay hidden until you turn on "Show me where".
- **Setup:** how far the start got, what works, what the reading costs, and **Hints**, a switch that is off at the start: with the police after you, the map then points to the nearest Pay 'n' Spray.

Map, icons, paintings and letters come from your own game's files. If they can't be read, the page draws its own simpler ones and Setup says why.

## Good to know

- The whole map is visible from the start, also what the story has not opened yet.
- Hunt counts what is in the world now. Early in a story that can be fewer than the game has.

## Needs

- DroidDeck on a handheld with two screens, such as the AYN Thor.
- The Steam version of the game. Known to work: 1.0.113.21181. Another build works as far as its values are found; Setup lists what is missing.

## Install

1. Back up your save: `steamapps/compatdata/1547000/pfx/drive_c/users/steamuser/Documents/Rockstar Games`.
2. Run this in a terminal on the handheld (DroidDeck's desktop, or Termux), or on a computer with the handheld connected over adb:

   ```sh
   curl -fsSL https://github.com/srsholmes/droiddeck-mods/releases/latest/download/install.sh | sh -s -- gta-sa
   ```

   No terminal? Download [gta-sa.ddcompanion](https://github.com/srsholmes/droiddeck-mods/releases/latest/download/gta-sa.ddcompanion) on the handheld.

3. In DroidDeck, open **More > Companions**, scroll to the end and tap **Import** next to the file, or **Browse** to pick your download. Turn it on for Grand Theft Auto: San Andreas - The Definitive Edition.
4. Start the game from Steam as always and load a save. The Rockstar launcher opens as before.

To update, do steps 2 and 3 again.

`GTASADS.exe` starts the game, then reads it from outside. It can't write to the game, the launcher or your saves, it loads nothing into them, and it is no mod loader. It is for the single-player game; there is no online part.

## If something fails

Open an issue with a picture of the Setup screen and `GTASADS/log.txt`. If you cancel in the Rockstar launcher, Steam may show the game as running for up to 12 minutes, because the helper waits that long. **Stop** in Steam ends it.

## Undo

Close the game and turn the companion off in DroidDeck. The swap is undone and the `GTASADS` folder is deleted. If the folder is still there, delete it by hand; no game file is in it.

## Not in it yet

District names, mission names, gang territory, the 100 % list, a trail of your last drive.

## Working on it

`bun run check` here, `bunx vitest run mods/gta-sa packages/gta-de` from the root (the helper's tests need a C compiler), and `game-src/build.sh` after a change to `game-src/` or `packages/gta-de/native/` (needs mingw-w64). For the preview with the game's art put your own `map.bin` and `art.bin` into `game-files/GTASADS/`. The code shared with the other two games: [packages/gta-de](../../packages/gta-de/README.md). Sources and licences: [NOTICES.md](NOTICES.md).
