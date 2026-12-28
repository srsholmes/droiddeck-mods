# Hades II

Which door, which boon, what you are building towards, and what the next boss does. Read only.

- `game/plugin/main.lua` runs in the game through [Hell2Modding](https://github.com/SGG-Modding/Hell2Modding), which DroidDeck downloads. It looks at the game a few times a second and sends what changed.
- The page, the advice and the messages are shared with Hades: [`packages/hades`](../../packages/hades). This folder holds what is only true for this game: slots, combos, bosses and where its pictures are.
- Written against Steam build 25481925. On another build the page says so and carries on.

- In places with more than four doors, such as the city of Ephyra, the page draws a small map with each reward at its door. Without positions it falls back to a list.
- The combo follows the boons you hold. The guide's combo for your weapon leads only at the start, or when it is about as near as the nearest one. A pin in the game always wins.

Test the plugin in a tiny made-up game. No game files needed; CI runs it too:

```sh
uv run --with lupa python mods/hades2/tests/plugin_test.py
```

Test it against your own copy of the game's scripts (a folder with `Scripts/` and `Game/Text/en/`):

```sh
uv run --with lupa python mods/hades2/tests/real_game.py <folder> --out session.jsonl
```

First test on the device: [docs/device-test.md](docs/device-test.md). Credits: [NOTICES.md](NOTICES.md).
