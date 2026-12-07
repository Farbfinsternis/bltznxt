#!/usr/bin/env bash
# Builds the Steam plugin with your copy of the Steamworks SDK.
#
#   ./build.sh [sdk folder] [output folder]
#
# The SDK is not part of BLTZNXT: Valve does not allow passing it on. Download
# it from https://partner.steamgames.com/downloads/list and give its "sdk"
# folder here or in STEAMWORKS_SDK. Without an output folder the plugin goes
# into plugins/bltzsteam of BLTZNXT and is there for every program.
# Linux: needs g++. Windows: build.bat, or this script in Git Bash.
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
root="${BLTZNXT:-$(cd "$here/../.." && pwd)}"
sdk="${1:-${STEAMWORKS_SDK:-}}"
out="${2:-$root/plugins/bltzsteam}"   # one folder per plugin, named like it
need_major=1 need_minor=65            # the oldest SDK the plugin is written for

if [ -z "$sdk" ] || [ ! -f "$sdk/public/steam/steam_api_flat.h" ]; then
  echo "Steamworks SDK not found: ./build.sh <sdk folder> (the folder that contains public/steam)" >&2
  exit 1
fi
# The first line "v1.65 ..." of Readme.txt is the version of the SDK
version="$(sed -n 's/^v\([0-9][0-9]*\.[0-9][0-9]*\).*/\1/p' "$sdk/Readme.txt" 2>/dev/null | sed -n 1p)"
if [ -n "$version" ]; then
  major="${version%%.*}"; minor="${version#*.}"
  if [ "$major" -lt "$need_major" ] || { [ "$major" -eq "$need_major" ] && [ "$minor" -lt "$need_minor" ]; }; then
    echo "Steamworks SDK $version is too old: $need_major.$need_minor or newer is needed" >&2
    exit 1
  fi
fi

mkdir -p "$out"
flags=(-std=c++17 -O2 -shared -Wall -I "$root/src/compiler" -I "$sdk/public")
case "$(uname -s)" in
  MINGW*|MSYS*|CYGWIN*)
    if [ -d "$root/tools/mingw64/bin" ]; then export PATH="$root/tools/mingw64/bin:$PATH"; fi
    # -static: no libstdc++/libwinpthread DLL next to the plugin
    g++ "${flags[@]}" -static "$here/bltzsteam.cpp" -o "$out/bltzsteam.dll" \
        "$sdk/redistributable_bin/win64/steam_api64.lib"
    cp "$sdk/redistributable_bin/win64/steam_api64.dll" "$out/"
    blitzcc="$root/bin/blitzcc.exe"
    ;;
  Linux)
    g++ "${flags[@]}" -fPIC -fvisibility=hidden "$here/bltzsteam.cpp" -o "$out/bltzsteam.so" \
        -L "$sdk/redistributable_bin/linux64" -lsteam_api -Wl,-rpath,'$ORIGIN'
    cp "$sdk/redistributable_bin/linux64/libsteam_api.so" "$out/"
    blitzcc="$root/bin/blitzcc"
    ;;
  *)
    echo "unsupported system: $(uname -s)" >&2
    exit 1
    ;;
esac

# --write: the description the compiler and the IDE read. This loads the
# plugin once, but does not start Steam.
"$blitzcc" -plugin-check --write "$out"
