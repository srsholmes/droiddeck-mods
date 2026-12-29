# For a starter that runs in place of a game's own .NET Framework exe: `. ../../../game-link/csharp-build/net472.sh`.
#   WINE_MONO  an unpacked wine-mono-*-x86.tar.xz: .NET Framework to compile against, and the public half of XNA's key
# net472 <options and files>     compiles for .NET Framework 4.7.2
# real_xna <outlines> <folder>   Wine Mono forwards XNA to its own library, but our program must name the real one. So it is
#                                compiled against outlines of it (Framework.cs, Game.cs), made in <folder>. Sets XNA to the options.
W=${WINE_MONO:?set WINE_MONO to an unpacked wine-mono}
. ../../../game-link/csharp-build/csc.sh
net472() { csc -langversion:latest "-r:$W/lib/mono/4.7.2-api/mscorlib.dll" "-r:$W/lib/mono/4.7.2-api/System.dll" "-r:$W/lib/mono/4.7.2-api/System.Core.dll" "$@"; }
real_xna() {
  "$DOTNET" run ../../../game-link/csharp-build/public-key.cs "$(ls "$W"/lib/mono/gac/Microsoft.Xna.Framework/*/*.dll)" "$2/xna.key"
  net472 -target:library -publicsign "-keyfile:$2/xna.key" "-out:$2/Microsoft.Xna.Framework.dll" "$1/Framework.cs"
  net472 -target:library -publicsign "-keyfile:$2/xna.key" "-r:$2/Microsoft.Xna.Framework.dll" "-out:$2/Microsoft.Xna.Framework.Game.dll" "$1/Game.cs"
  XNA="-r:$2/Microsoft.Xna.Framework.dll -r:$2/Microsoft.Xna.Framework.Game.dll"
}
