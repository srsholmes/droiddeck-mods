#!/bin/sh
# Chromium 109 (the Thor's WebView version) from Playwright's server, for Apple silicon or Linux x64.
set -e
dir=${1:-$HOME/Work/personal/toolchains/chromium-109}
case $(uname) in
  Darwin) zip=chromium-mac-arm64 exe=chrome-mac/Chromium.app/Contents/MacOS/Chromium ;;
  *) zip=chromium-linux exe=chrome-linux/chrome ;;
esac
mkdir -p "$dir"
curl -fsS -o "$dir/c109.zip" "https://cdn.playwright.dev/builds/chromium/1041/$zip.zip"
if [ "$(uname)" = Darwin ]; then ditto -xk "$dir/c109.zip" "$dir"; else unzip -q "$dir/c109.zip" -d "$dir"; fi
rm "$dir/c109.zip"
"$dir/$exe" --version
