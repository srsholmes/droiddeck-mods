# Final Fantasy X

[← All companions](../../README.md#the-companions)

Bottom-screen companion for Final Fantasy X, in the Steam version of FINAL FANTASY X/X-2 HD Remaster (359870).

**Status: 0.1.10. The switch for 60 frames a second has not run on a handheld as it is here.** The mod behind it did, set up by hand on the Thor on 1 January 2027 with UnX and this companion: 58 to 60 frames a second standing, walking and in a boss fight, also at speed x2 and x4, and 16 of 16 starts worked with the same two changes the switch makes. Voiced scenes, big spells and summons, the Sphere Grid and long sessions are untried at 60. **The Boost tab ran on the Thor on 30 December 2026**, with UnX, from edited copies of a save. Seen working: speed, no random fights and x10, Can't be hurt, Overdrive, Supercharge, Auto-battle, Play the enemies, Stop time, Free camera and Al Bhed, and all of it was off again after a restart. On 1 January 2027 the rest of it was tested on a PC with SteamOS: Critical doubles a hit, Sensor works with any weapon, Tough enemies lose none, a hit does the damage chosen (9,999 at most with an ordinary weapon), and AP for all, AP x100, gil x100 and rare drops all pay out. Starting without the launcher worked, and so did going back. Reading took 0.2 to 0.7% of the time. The rest was played there on 28 December without problems; three later boss fights were won from edited saves, one of them through all its forms, and a fourth was fought for a few turns: names, health, turn order and states matched the game. The story between and the other bosses are untried. On 1 January 2027 the fixed build ran on the Thor, with UnX and with and without the launcher, at the game's 30 frames a second: the pink X, the green ways out, and the letters on enemies of the same name were as in the game, and so were the party, the health and the turn order.

## Screenshots

<img src="docs/screenshots/both-screens.jpg" alt="Final Fantasy X on both screens: a fight above, turn order and weaknesses below, with Hints on" width="480">

<img src="docs/screenshots/map.jpg" alt="The map with Tidus and the save sphere" width="400">
<img src="docs/screenshots/boost.jpg" alt="The Boost tab: speed, random fights and damage of a hit" width="400">

The fight is shown with **Hints** on.

## What it shows

- **Battle:** the turn order, your party's HP and MP, and after Scan or with Sensor the target's health, weaknesses and the game's own text for it. Many enemies are immune to Sensor; of those it shows nothing.
- **Map:** the paths of the game's own small map, you, the goal, save spheres, exits and things to use (a pink X) it marks, and the chests you have opened.
- **Boost:** cheats as buttons, see below.
- **Setup:** which parts work, and why one doesn't.
- **Settings:** the Hints switch, and **Launcher: Shown / Skipped**. With Skipped, starting the game from Steam opens Final Fantasy X straight away. It is Shown until you change it, and again after installing or updating the companion. For Final Fantasy X-2, or the launcher's own settings, set it back to Shown first.

**Hints** are off until you turn them on, in Settings or by tapping "Hints are off". The choice is remembered. They add:

- **Battle:** the target's health and weaknesses straight away, or still only after Scan if you prefer, and who can cast the right spell and when.
- **Map:** a dotted way to the goal, the treasures not taken yet, and Al Bhed Primers in the area. About 65 of the game's treasures can't be tracked: most are rewards, such as Belgemine's and the Monster Arena's, and four appear by themselves in the temples. Where a chest can hold one of several things, as in the Omega Ruins, the map says only that it is there. There, opening one chest ticks all of its group, as the game itself does. A second setting also names the next Primer elsewhere, which can be later in the story.

## 60 frames a second

The game draws 30 frames a second. **Settings > 60 frames a second > On** starts it with [FFX-60fps](https://github.com/peternguyenst/FFX-60fps) by peternguyenst, which draws one more between each two; the game's speed and its fights stay as they are. It is off until you turn it on, and a change counts from the next start.

- Off means the mod is not loaded at all.
- If the game closes or freezes in the first 35 seconds or so, the next start goes without the mod by itself, and Settings says so. Closing the game yourself that early counts too; just turn it on again.
- If it goes wrong later, turn it off in Settings and start the game again.
- While it is on, the game's own Config page has more rows, such as the frame rate. They belong to the mod. Leave the frame rate at 60 on a handheld.
- Voiced scenes play at 30, so that voices and lips stay together.

Turning the companion on downloads the mod from its own release; it is not in this package. Two places in it are changed in memory, for handhelds with an ARM processor, see [NOTICES.md](NOTICES.md). Already installed it by hand? Your files are kept aside while the companion is on and come back when you turn it off.

## Boost

Final Fantasy X has boosters behind the F keys of a keyboard, and its makers left more switches inside. **Boost** has them as buttons. Nothing happens without a tap, the tab says **Boost on** while something is on, and after each start of the game all of it is off again. They change the running game, not your save; what you win with them is saved with the rest. **Steam achievements count as always:** in the tests a big hit with several of these on unlocked Power Strike (9,999 damage).

- **Speed:** normal, x2 or x4. Films stay as they are.
- **Random fights:** none, normal, or x10. Fights of the story come as always.
- **Damage of a hit:** normal, 1, 10,000 or 99,999. Without Break Damage Limit on the weapon the game stops at 9,999.
- **The game's own:** Auto-battle, Supercharge (HP, MP and Overdrive are full at each turn), Al Bhed in your language without the Primers, which stay as they are, and Stop time.
- **Your party:** hits take no HP, Overdrive always ready, every hit critical, Sensor on every weapon. Death and other states still work on a party that can't be hurt.
- **After a fight:** AP for everybody, AP x100, gil x100, rare drops every time.
- **For trying things out:** choose for the enemies, enemies that can't be hurt, and a camera the right stick turns.

UnX has some of these too. The page shows what is on in the game, whoever switched it, except AP for all and speeds that UnX sets by itself.

Final Fantasy X-2 is left alone.

## Needs

- DroidDeck with bottom-screen companions, and the internet when you turn the companion on.
- The game build of 2026-09-10 (Steam build 25501027), in English. On any other build it says so and reads nothing.
- UnX may stay installed; it is not touched.

## Install

1. **Back up your save**: copy `steamapps/compatdata/359870/pfx/drive_c/users/steamuser/Documents/SQUARE ENIX/FINAL FANTASY X&X-2 HD Remaster` somewhere safe. If it is not there, search for `ffx_000`.
2. Run this in a terminal on the handheld (DroidDeck's desktop, or Termux), or on a computer with the handheld connected over adb:

   ```sh
   curl -fsSL https://github.com/srsholmes/droiddeck-mods/releases/latest/download/install.sh | sh -s -- ffx
   ```

   No terminal? Download [ffx.ddcompanion](https://github.com/srsholmes/droiddeck-mods/releases/latest/download/ffx.ddcompanion) on the handheld.

3. Close the game. In DroidDeck, open **More > Companions**, scroll to the end and tap **Import** next to the file, or **Browse** to pick your download. Turn it on for Final Fantasy X/X-2.
4. Start the game from Steam as always. The usual launcher appears. Choose FFX and load a save. To go without the launcher from then on, tap **Settings > Launcher > Skipped**.

To update, do steps 2 and 3 again.

`FFXDS.exe` starts that launcher, or `FFX.exe` itself if you chose so, then reads the running game from outside. It writes to the game only what you tap on Boost, and never to your saves or the game's files. `dbghelp.dll`, `fps60_ffx.dll` and `fps60.ini` next to the game belong to the switch for 60 frames a second. Pictures, font and texts are copied from your own game into `FFXDS/cache/`; none are in the package.

## If something fails

Open an issue with a picture of the Setup screen and `FFXDS/FFXDS.log` from the game's folder, with 60 frames a second on also `fps60.log`. Copy the log before the next start, which empties it.

## Undo

Close the game and turn the companion off in DroidDeck. The launcher swap is undone and the `FFXDS` folder is deleted. If the folder is still in the game's folder, delete it by hand; no game file is in it. After playing at 60, `fps60.log`, older ones such as `fps60.1.log` and perhaps `fps60_crash_*.dmp` stay in the game's folder; you can delete them too.

## Working on it

`bun run check` here, and `game-src/build.sh` after a change to `game-src/` (needs mingw-w64). Sources and licences: [NOTICES.md](NOTICES.md).
