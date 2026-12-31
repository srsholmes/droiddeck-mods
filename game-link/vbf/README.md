# Pieces of a VBF archive

FFX and FFXII keep everything in one archive of many gigabytes. `vbf.c` copies the few files a page needs out of the player's own archive into cache files next to the helper; `readBlocks` of `@mods/art` unpacks them on the page. For helpers on [`../native`](../native):

1. The package brings `cache/<name>.bin` for every pack, empty.
2. `vbf_setup(archive, cache_dir, packs, count)` at the start, `vbf_start()` once a save is loaded, `vbf_body()` for a topic that says which files may be read.
3. Build with `../../../game-link/vbf/vbf.c` and `-I../../../game-link/vbf`, and list `game-link/vbf/*.[ch]` in `built.sha256`.

A mod that uses it names in its `NOTICES.md`: RetroWave64's Recomp and Cybranfox's FFXII Thor Companion (both MIT), for the layout of the archive.

`mods/ffx` has an older copy of its own (`art.c`). Move it over when its helper is built and tried again anyway.
