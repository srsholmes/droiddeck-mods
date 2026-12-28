# For a mod's build.sh: `. ../../../game-link/csharp-build/csc.sh`, from mods/<id>/game-src. Finds the compiler of the .NET SDK.
#   DOTNET   the dotnet command, SDK 10 or newer
# csc <options and files>: compiles without any library of its own, the same bytes for the same source in every folder.
DOTNET=${DOTNET:-dotnet}
export DOTNET_CLI_TELEMETRY_OPTOUT=1 DOTNET_NOLOGO=1
CSC=$(ls "$(dirname "$("$DOTNET" --list-runtimes | sed -n 's/^Microsoft.NETCore.App .*\[\(.*\)\]/\1/p' | head -1)")"/../sdk/*/Roslyn/bincore/csc.dll | sort -V | tail -1)
csc() { "$DOTNET" "$CSC" -nologo -noconfig -nostdlib -optimize -deterministic -debug- "-pathmap:$PWD=/" "$@"; }
