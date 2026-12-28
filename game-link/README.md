# The game side's end of the link

| Folder          | For                                                                                                                                                                                                                                             |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `csharp/`       | mods and starters in C#, on .NET Framework 4, Mono or later: `CompanionLink`, `Part` (one topic's work, turned off after three failures), `ModLog`. `CompanionLink` needs Newtonsoft.Json, or the few names of it that Celeste's starter brings |
| `csharp35/`     | the link for Unity 4 and 5 (.NET 2.0/3.5), without other libraries                                                                                                                                                                              |
| `csharp-build/` | for `build.sh`: `csc.sh` finds the compiler, `net472.sh` compiles a starter that stands in for a .NET Framework game; and the tests of all C# here                                                                                              |
| `native/`       | helpers in C that read a game from outside. See its README                                                                                                                                                                                      |

Compile every `.cs` file of `csharp/`, and list the folder in `built.sha256`. A change here means rebuilding every mod that uses it, and a new try on the Thor.
