# Black Mesa

[← All companions](../../README.md#the-companions)

A page for the bottom screen while you play Black Mesa (Steam) in DroidDeck.

**Status: 0.1.0. It ran on the Thor on 31 December 2026**, with the Steam build of game version 100002: health, suit power, magazine, reserve, the other ammo, the weapon in hand, the chapter and its part match the game, and the main menu, loading, quitting and turning the companion off work. The game keeps 59.9 frames a second with it, and no frame took longer than 28 ms in 20 seconds, the same as without it. On a Windows PC, on 1 January 2027, all 14 weapons, firing, reloading, getting hurt, dying, saving and loading, and the chapters Surface Tension, Lambda Core, Xen, Gonarch's Lair, Interloper, Nihilanth and End Game matched the game too. Not tried yet: workshop campaigns, online play and long sessions.

<img src="docs/screenshots/both-screens.jpg" alt="Black Mesa on both screens: a room with the shotgun in hand above; below it the shotgun with 8 shells and 8 left, 81 pistol rounds, 100 health and no suit power" width="480">

## What it shows

- **Suit**: the weapon in hand with its ammo, your health and suit power, and all your other ammo at once. Only kinds you carry are there. Health and suit power turn red below 25, as in the game.
- **Place**: the chapter, which part of it you are in, and the chapters behind you. Nothing ahead is named.
- **Setup**: how far the link got, versions, and where the log file is.

The numbers are read four times a second. Tau Cannon and Gluon Gun use the same ammo and are not told apart.

Pictures and the typeface come from your own copy of the game. Without them the page uses simple drawings of its own.

It only reads. Saves, settings, achievements and the game's own files are never changed.

## Online play

**To play on servers with anti-cheat (VAC), turn the companion off first**: such a server could take a program that reads the game for a cheat, so the companion makes sure that a game it reads can't join one.

- The helper always starts the game with `-insecure`, as the first option. With that option the game does not ask for anti-cheat, and its engine turns down servers that use it.
- It reads only the very process it started itself, never another Black Mesa, for example one that Steam started again. The page then says so.
- Before it reads anything else, it checks that this process really has `-insecure` on its command line. It asks Windows; where that can't tell, as under Proton, it looks at the command line the game itself keeps, and lets go of the game at once if the option is missing there.
- On another computer's server without anti-cheat it lets go of the game and reads nothing more until the next start.

What `-insecure` does otherwise:

- Single player: it was played with the option on. In the game's files the engine and the client look at the option for joining servers, for the check of the game's signed files, for the game's own server and for where menu files may come from, and for nothing else that was found.
- Achievements: the check that decides about them asks for Steam, cheats and commentary mode, not for this option. That was read in the free dedicated server, not in the game's own `server.dll`, and not tried in the game.
- Saves: with the option on, saving and loading worked on the Thor, also loading a save made without it.

## Needs

- DroidDeck on the AYN Thor.
- The Steam version of Black Mesa (362890), the Windows build.

## Install

1. Back up your saves: copy the folder `bms/save` out of the game's folder.
2. Run this in a terminal on the handheld (DroidDeck's desktop, or Termux), or on a computer with the handheld connected over adb:

   ```sh
   curl -fsSL https://github.com/srsholmes/droiddeck-mods/releases/latest/download/install.sh | sh -s -- black-mesa
   ```

   No terminal? Download [black-mesa.ddcompanion](https://github.com/srsholmes/droiddeck-mods/releases/latest/download/black-mesa.ddcompanion) on the handheld.

3. In DroidDeck, open **More > Companions**, scroll to the end and tap **Import** next to the file, or **Browse** to pick your download. Turn it on for Black Mesa.
4. Start the game from Steam or DroidDeck as always and load a save.

`BMDS.exe` starts the game with the options you chose and `-insecure` (see [Online play](#online-play)), then reads it from outside. It cannot write to the game or your saves.

## If something fails

Open an issue with a picture of the page and `BMDS/BMDS.log` from the game's folder. Copy the log before the next start, which empties it, and before turning the companion off, which removes it. No names and no Steam id are in it.

After an update of the game the page may say that the version isn't supported, or show only Place. The game itself is fine then.

## Undo

Close the game and turn the companion off in DroidDeck. The game starts directly again and the `BMDS` folder is deleted. If the folder is still there, delete it by hand; no game file is in it.

## Working on it

`bun run check` and `bun run pack` here build the page and the package. `game-src/build.sh` builds the helper after a change to `game-src/` (needs mingw-w64). For a preview with the game's pictures, put `bms/bms_misc_*.vpk` and `bms/bms_textures_*.vpk` into `game-files/` and add `?art` to the address.

The helper is built on [`game-link/native`](../../game-link/native/README.md). No address of the game is written down in it. At every start `game-src/layout.c` works out where things are from `bms/bin/client.dll` and `bin/engine.dll` on disk, by the names those two carry: the client's own list of the player's fields, compared with the list of what it receives from the server, and the names of classes. Then it checks that the running game is that same build. If something is missing or does not agree, that part is not read.

Why not the console: the engine writes and flushes its log once for every printed line, and the command that prints health and ammo prints some hundreds of lines in one frame. It cannot be split or made shorter.

Licences: [NOTICES.md](NOTICES.md).
