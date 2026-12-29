#!/bin/sh
# Puts DroidDeck companions where DroidDeck looks for files to import.
#
#   curl -fsSL https://github.com/srsholmes/droiddeck-mods/releases/latest/download/install.sh | sh -s -- hades2
#
# Run it on the handheld (DroidDeck's desktop terminal, or Termux) or on a computer with the handheld connected over adb.
# Without a name it lists the companions. DD_COMPANIONS_DIR picks another folder.
set -eu

URL=${DD_COMPANIONS_URL:-https://github.com/srsholmes/droiddeck-mods/releases/latest/download}
FOLDER=Download/DroidDeck/Companions

die() {
  echo "$*" >&2
  exit 1
}

get() {
  curl -fsSL --retry 2 --connect-timeout 20 -o "$2" "$URL/$1" || die "Could not download $URL/$1"
}

sha() {
  if command -v sha256sum >/dev/null 2>&1; then sha256sum "$1"; else shasum -a 256 "$1"; fi | cut -d ' ' -f 1
}

# Prints the folder on this device that DroidDeck imports from, if this is the handheld.
local_folder() {
  if [ -n "${DD_COMPANIONS_DIR:-}" ]; then
    echo "$DD_COMPANIONS_DIR"
    return
  fi
  # DroidDeck's Linux shows the shared storage as ~/Storage; Termux and other Android terminals have /sdcard.
  for storage in "$HOME/Storage" /sdcard; do
    if [ -d "$storage/Download" ] && [ -w "$storage/Download" ]; then
      echo "$storage/$FOLDER"
      return
    fi
  done
}

# Everything is in functions, so a download of this script that breaks off runs nothing.
main() {
  command -v curl >/dev/null 2>&1 || die "This needs curl."
  tmp=$(mktemp -d)
  trap 'rm -rf "$tmp"' EXIT
  trap 'exit 1' HUP INT TERM
  tab=$(printf '\t')
  get companions.txt "$tmp/companions.txt" # id, version, sha256, name

  if [ $# = 0 ]; then
    echo "Companions:"
    while IFS=$tab read -r id version _ name; do printf '  %-20s %s (%s)\n' "$id" "$name" "$version"; done <"$tmp/companions.txt"
    echo
    echo "Install one or more by name, or all of them:"
    echo "  curl -fsSL $URL/install.sh | sh -s -- <name> [<name> ...]"
    echo "  curl -fsSL $URL/install.sh | sh -s -- all"
    return
  fi
  # shellcheck disable=SC2046 # one word per companion is the point
  [ "$*" != all ] || set -- $(cut -f 1 "$tmp/companions.txt")

  # Every name is known before anything is downloaded, and every file is right before anything is put in place.
  for id; do
    cut -f 1 "$tmp/companions.txt" | grep -qxF -e "$id" || die "There is no companion called \"$id\". Run this without a name to see the list."
  done
  for id; do
    get "$id.ddcompanion" "$tmp/$id.ddcompanion"
    want=$(while IFS=$tab read -r other _ sum _; do [ "$other" != "$id" ] || echo "$sum"; done <"$tmp/companions.txt")
    [ "$(sha "$tmp/$id.ddcompanion")" = "$want" ] || die "$id did not download correctly. If a release is being published right now, try again in a minute."
  done

  folder=$(local_folder)
  if [ -n "$folder" ]; then
    mkdir -p "$folder"
    for id; do cp "$tmp/$id.ddcompanion" "$folder/$id.ddcompanion"; done
    echo "Saved in $folder: $*"
  elif command -v adb >/dev/null 2>&1 && adb get-state </dev/null >/dev/null 2>&1; then
    # adb would swallow the rest of a script that comes in through a pipe, hence /dev/null
    adb shell mkdir -p "/sdcard/$FOLDER" </dev/null
    for id; do adb push "$tmp/$id.ddcompanion" "/sdcard/$FOLDER/$id.ddcompanion" </dev/null >/dev/null; done
    echo "Copied to $FOLDER on the handheld: $*"
  else
    for id; do cp "$tmp/$id.ddcompanion" "./$id.ddcompanion"; done
    echo "No handheld found (or adb sees more than one device), so this was saved in the current folder: $*"
    echo "Copy it to $FOLDER on the handheld."
  fi
  echo
  echo "Now in DroidDeck: More > Companions, scroll to Import at the end, and tap Import next to the file."
  echo "The first time, also open the companion in that list and tap Turn on."
}

main "$@"
