# Hades II

Which door, which boon, what you are building towards, and what the next boss does, on the bottom screen while you play. It only reads the game.

**Status: 0.1.4, tested on a Mac only.** 0.1.2 was tested on the Thor. What changed since is new there: one bar for group fights, the texts of Chaos curses, names after a language change, and how the game's pictures are unpacked. What to check first: [docs/device-test.md](docs/device-test.md).

## What it shows

- **Doors:** what each open door can do for your build. In places with more than four doors, such as the city of Ephyra, a small map with each reward at its door; without positions, a list.
- **Offer:** the choices in the game's order, each with a reason, and what a Chaos curse does.
- **Build:** the Duo or Legendary boon to aim for and what is still missing. The combo follows the boons you hold. The guide's combo for your weapon leads only at the start, or when it is about as near as the nearest one. A pin in the game always wins.
- **Boss:** health and where the fight changes, with tips for Hecate. A boss is named before the fight only if you have met it.
- **Run:** health, magick, Hex, gold and the six slots.

## Needs

DroidDeck with bottom-screen companions, and Hades II from Steam (app 1145350), Windows version. Written against Steam build 25481925. On another build the page says so and carries on.

## Install

1. **Back up your saves**: DroidDeck, Hades II's settings, **Game saves**, export.
2. Copy `hades2-0.1.4.ddcompanion` to `Download/DroidDeck/Companions` and import it under **All companions**.
3. Choose it in Hades II's settings, **Bottom-screen companion**, and start the game. The first time, DroidDeck fetches the mod loader (4 MB), so be online.

## Undo

Close the game, then Hades II's settings, **Bottom-screen companion**, **Off**. `Ship/d3d12.dll` must be gone then. The folder `Ship/ReturnOfModding` may stay behind with the loader's own notes; it does nothing without that file and can be deleted.

## Working on it

- `game/plugin/main.lua` runs in the game through [Hell2Modding](https://github.com/SGG-Modding/Hell2Modding). It looks at the game a few times a second and sends what changed.
- The page, the advice and the messages are shared with Hades: [`packages/hades`](../../packages/hades). This folder holds what is only true for this game: slots, combos, bosses and where its pictures are.

`bun run check` and `bun run pack` here build the page and the package. The plugin needs no building.

Test the plugin in a tiny made-up game. No game files needed; CI runs it too:

```sh
uv run --with lupa python mods/hades2/tests/plugin_test.py
```

Test it against your own copy of the game's scripts (a folder with `Scripts/` and `Game/Text/en/`):

```sh
uv run --with lupa python mods/hades2/tests/real_game.py <folder> --out session.jsonl
```

Licences: [NOTICES.md](NOTICES.md). Plan: [docs/plan.md](docs/plan.md).
