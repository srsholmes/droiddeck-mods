# Notices

This companion is MIT licensed, see `LICENSE`. It uses work by others. Their licences are in `licenses/`, which is part of the package too.

| From                                                                                                              | Licence                   | What                                                                                                                    | Where                         |
| ----------------------------------------------------------------------------------------------------------------- | ------------------------- | ----------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| [mpgtasan](https://github.com/kalilvini/mpgtasan), Copyright (c) 2026 Karimov-Akbar                               | MIT                       | The code patterns that find the game's values, and how its objects are laid out. **Changed:** copied into our own table | `game-src/game.c`             |
| [BaileyPillon/spira-companion-releases](https://github.com/BaileyPillon/spira-companion-releases)                 | MIT                       | How to find and open the game                                                                                           | `game-link/native/plat_win.c` |
| [UnifrakturCook](https://github.com/google/fonts/tree/main/ofl/unifrakturcook) by j. 'mach' wust and Peter Wiegel | SIL Open Font License 1.1 | Titles, until the game's own letters are read                                                                           | `src/fonts/`                  |
| [Michroma](https://github.com/googlefonts/Michroma-font) by The Michroma Project Authors                          | SIL Open Font License 1.1 | Numbers, until the game's own letters are read                                                                          | `src/fonts/`                  |
| [Barlow](https://github.com/jpt/barlow) by The Barlow Project Authors                                             | SIL Open Font License 1.1 | Text                                                                                                                    | `src/fonts/`                  |

Facts only, no code: the icon and weapon numbers of San Andreas as the modding community documents them (re3 and reVC, gta-reversed, hoXyy's work on the Definitive Edition).

The game's files are packed with Oodle. The helper has no unpacker of its own: it calls the one that is part of the player's installed game.

Grand Theft Auto: San Andreas, its pictures, map, letters and names belong to Rockstar Games and Take-Two Interactive. None of its files, pictures or program are in this repository or the package. The helper reads them from the player's own installed game and keeps what the page needs in the game's folder. The skyline, the bricks, the icons of the tabs and the rough map were drawn for this companion. This is a fan project without any tie to Rockstar Games.
