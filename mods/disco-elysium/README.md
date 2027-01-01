# Disco Elysium

[← All companions](../../README.md#the-companions)

![Disco Elysium on the top screen, in the hostel's cafeteria; below it the companion with all 24 skills, their portraits, the time, health, morale and money](docs/screenshots/both-screens.jpg)

Bottom-screen companion for the Steam version of Disco Elysium (632470).

**Status: 0.1.0, ran on the Thor on 30 December 2026** with the game's build of 22 October 2026. All 24 skills, health, morale, money and time were the same as in the game, the open tasks were those of the journal, and the paintings loaded. On 1 January 2027 it was compared with the game on a Windows PC, with edited copies of saves: tasks in every state, thoughts from learning to finished, clothes on and off, a level gained, damage, and what a smoke gives. Not tried: using a drink or a smoke by hand. On Windows the game doesn't load the helper by itself. On 1 January 2027 the fixed build ran on the Thor with an edited copy of a save: finished thoughts list every bonus in the words of the thought cabinet, and a hurt skill says "Damage". All 24 skills, health, morale, money, the time and the tasks compared matched the game, at 57 to 59 frames a second, the same as with the companion off.

## What it shows

A strip that is always there: day and time, money, health and morale. Below it, one of three pages:

- **Case.** Your open tasks in the game's own words, newest first, each with its steps. Finished ones are folded away, without them.
- **Skills.** All 24, under their four attributes. Tap one to see where its number comes from: the attribute, your points, clothes, thoughts and drugs. Points you have not spent are on the tab.
- **Effects.** The thoughts you have, with the time left on the one you are working through, and what you wear, each with what it does.

Tasks, thoughts, clothes and what they do are in the language of the game. The names of skills, attributes and places on the body are always English.

It shows only what your own journal, cabinet and wardrobe hold. Checks, thoughts and things you have not found are never sent to the page, so there is nothing to switch off.

The portraits, the paintings of your thoughts and the skies behind the pages come out of your own copy of the game while the page is open. None of them is in this package. Where one cannot be read, a plainer ground takes its place, and Setup says why.

It only reads. It changes nothing in the game, your saves or your achievements. If DroidDeck is not listening, the game goes on as always.

## Needs

- DroidDeck on a handheld with two screens, such as the AYN Thor.
- The Steam version of the game (app 632470), The Final Cut. A version nobody has checked is said on the page.
- No mod loader. Another mod that also needs `version.dll` cannot be used together with this one.

## Install

1. Back up your saves: copy `steamapps/compatdata/632470/pfx/drive_c/users/steamuser/AppData/LocalLow/ZAUM Studio/Disco Elysium/SaveGames` somewhere safe.
2. Run this in a terminal on the handheld (DroidDeck's desktop, or Termux), or on a computer with the handheld connected over adb:

   ```sh
   curl -fsSL https://github.com/srsholmes/droiddeck-mods/releases/latest/download/install.sh | sh -s -- disco-elysium
   ```

   No terminal? Download [disco-elysium.ddcompanion](https://github.com/srsholmes/droiddeck-mods/releases/latest/download/disco-elysium.ddcompanion) on the handheld.

3. In DroidDeck, open **More > Companions**, scroll to the end and tap **Import** next to the file, or **Browse** to pick your download. Turn it on for Disco Elysium.
4. Start the game and load a save.

To update, do steps 2 and 3 again.

## If something fails

Open an issue with a picture of the Setup page (the gear) and `disco-elysium-companion.log` from the game's folder. Copy it before the next start, which empties it. If the game does not start at all, delete `version.dll` from its folder by hand.

## Undo

Close the game and turn the companion off in DroidDeck. That removes what it added to the game's folder: `version.dll` and `disco-elysium-companion.log`.

## Working on it

`bun run check` in this folder. `bun scripts/fixtures.ts` writes the made-up situations in `fixtures/`, `bun scripts/render.ts <folder>` makes a picture of each.

The game part is built by `game-src/build.sh` and needs llvm-mingw, on the PATH or its folder in `LLVM_MINGW`. `src/game-side.test.ts` runs its reading code against a made-up game and notices a forgotten build.

The preview has no paintings by itself. Put `sharedassets1.assets`, `resources.assets` and the `.resS` file of each from your own copy into `game-files/disco_Data/`, which git ignores, and add `?art` to the address.

Licences: [NOTICES.md](NOTICES.md).
