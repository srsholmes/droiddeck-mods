# Notices

This companion is MIT licensed, see `LICENSE`. It uses work by others. Their licences are in `licenses/`, which is part of the package too.

| From                                                                                              | Licence | What                                                                                                            | Where                                      |
| ------------------------------------------------------------------------------------------------- | ------- | --------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| [Pseudoarc/ctrando](https://github.com/Pseudoarc/ctrando)                                         | MIT     | What the game's story flags and element numbers mean                                                            | `src/data/story.ts`, `src/logic/advice.ts` |
| [BaileyPillon/spira-companion-releases](https://github.com/BaileyPillon/spira-companion-releases) | MIT     | How to find and open the game, by way of our Final Fantasy X companion                                          | `game-link/native/plat_win.c`              |
| [TemplarServant/BelthasarProject](https://github.com/TemplarServant/BelthasarProject)             | MIT     | The gzip unpacker follows the one in its `src/png.c`. **Changed:** other names and checks, gzip instead of zlib | `game-src/arc.c`                           |
| [bcdec](https://github.com/iOrange/bcdec) by Sergii Kudlai                                        | MIT     | The BC7 picture decoder that comes with our shared code; this page does not use it                              | `packages/art/src/bc7.ts`                  |
| Cinzel                                                                                            | OFL 1.1 | Font                                                                                                            | `src/fonts/`                               |
| Alegreya Sans                                                                                     | OFL 1.1 | Font                                                                                                            | `src/fonts/`                               |

Facts about the game were compared with foresight (GPL-3.0), CTNx (GPL-3.0) and CTViewer (MIT). No code of those three is in here. Which parts a boss has and which to hit first was also compared with ctrando and BelthasarProject.

Chrono Trigger, its pictures and texts belong to Square Enix. None of its pictures are in this repository or the package. `CTDS.exe` copies what the page shows from the player's own installed game into `CTDS/cache/` on the player's own device, and turning the companion off deletes it. This is a fan project without any tie to Square Enix.
