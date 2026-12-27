# Hades II

Which door, which boon, what you are building towards, and what the next boss does. Read only.

- `game/plugin/main.lua` runs in the game through [Hell2Modding](https://github.com/SGG-Modding/Hell2Modding), which DroidDeck downloads. It looks at the game a few times a second and sends what changed.
- The page, the advice and the messages are shared with Hades: [`packages/hades`](../../packages/hades). This folder holds what is only true for this game: slots, combos, bosses and where its pictures are.
- Written against Steam build 25481925. On another build the page says so and carries on.

Test the plugin against your own copy of the game's scripts (a folder with `Scripts/` and `Game/Text/en/`):

```sh
uv run --with lupa python mods/hades2/tests/real_game.py <folder> --out session.jsonl
```

First test on the device: [docs/device-test.md](docs/device-test.md). Credits: [NOTICES.md](NOTICES.md).
