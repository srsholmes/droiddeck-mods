# Notices

This companion is licensed under the GPL-3.0; see `LICENSE`. The shared code it uses from `packages/` and `game-link/` keeps the repository's MIT license.

Source code, including both DLLs and how to build them: https://github.com/srsholmes/droiddeck-mods, folder `mods/ff9`.

| Used here                                                                                                                                                                | From                                                                                      | License                                       |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------- | --------------------------------------------- |
| How the steal rolls work (`src/logic/steal.ts`), the loading and class names the game part relies on, how the boosters are switched (`UIKeyTrigger.HandleBoosterButton`) | [Memoria](https://github.com/Albeoris/Memoria)                                            | MIT, `licenses/Memoria-MIT.txt`               |
| Which members of the game's classes the game part reads (`game-src/mod/Game.cs`)                                                                                         | ff9-recomp-android                                                                        | GPL-3.0, `LICENSE`                            |
| The template and shared code this companion is built on                                                                                                                  | [DroidDeck companion template](https://gitlab.com/droiddeck/DroidDeck-Companion-Template) | MIT                                           |
| Uncial Antiqua (`src/fonts`)                                                                                                                                             | Astigmatic                                                                                | SIL OFL 1.1, `licenses/uncialantiqua-OFL.txt` |
| Alegreya Sans (`src/fonts`)                                                                                                                                              | Juan Pablo del Peral, Huerta Tipográfica                                                  | SIL OFL 1.1, `licenses/alegreyasans-OFL.txt`  |

The guide tips in `src/data/tips.ts` are written in our own words. The walkthroughs they were checked against are named in that file.

No art, sound or text of the game is in this repository or in the package. The pictures in `game/DroidDeckCompanion/art` are empty 1x1 placeholders; the game part replaces them on the player's own device with copies from the player's own game.

FINAL FANTASY IX is a trademark of Square Enix. This is an unofficial fan project.
