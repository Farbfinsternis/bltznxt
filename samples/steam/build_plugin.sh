#!/usr/bin/env bash
# Builds the Steam test plugin into plugins/ next to the sample programs.
#
#   STEAMWORKS_SDK=/path/to/sdk ./build_plugin.sh
#
# The Steamworks SDK is not part of BLTZNXT: Valve does not allow passing it
# on. Download it from https://partner.steamgames.com/downloads/list (free
# with a Steam account) and point STEAMWORKS_SDK at its "sdk" folder.
# Windows: run in Git Bash with the MinGW of BLTZNXT (tools/mingw64) in PATH.
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../.." && pwd)"
sdk="${STEAMWORKS_SDK:-}"
if [ -z "$sdk" ]; then
  for d in /f/dev/steamworks_sdk "$HOME/steamworks_sdk"; do
    [ -f "$d/public/steam/steam_api.h" ] && sdk="$d" && break
  done
fi
if [ -z "$sdk" ] || [ ! -f "$sdk/public/steam/steam_api.h" ]; then
  echo "Steamworks SDK not found - set STEAMWORKS_SDK to its sdk folder" >&2
  exit 1
fi

out="$here/plugins/bltzsteam"   # one folder per plugin
mkdir -p "$out"
flags=(-std=c++17 -O2 -shared -Wall -I "$root/src/compiler" -I "$sdk/public")

case "$(uname -s)" in
  MINGW*|MSYS*|CYGWIN*)
    if [ -d "$root/tools/mingw64/bin" ]; then export PATH="$root/tools/mingw64/bin:$PATH"; fi
    cp "$sdk/redistributable_bin/win64/steam_api64.dll" "$out/"
    # -static: no libstdc++/libwinpthread DLL next to the plugin; only
    # steam_api64.dll stays a DLL (through its import library)
    g++ "${flags[@]}" -static \
        "$here/plugin/bltzsteam.cpp" -o "$out/bltzsteam.dll" \
        "$sdk/redistributable_bin/win64/steam_api64.lib"
    ;;
  Linux)
    cp "$sdk/redistributable_bin/linux64/libsteam_api.so" "$out/"
    g++ "${flags[@]}" -fPIC -fvisibility=hidden \
        "$here/plugin/bltzsteam.cpp" -o "$out/bltzsteam.so" \
        -L "$out" -lsteam_api -Wl,-rpath,'$ORIGIN'
    ;;
  *)
    echo "unsupported system: $(uname -s)" >&2
    exit 1
    ;;
esac

echo "built: $(ls "$out")"

# The description the compiler and the IDE read (bltzsteam.bltzplug); this
# loads the plugin once, which needs steam_api next to it - copied above
blitzcc="$root/bin/blitzcc"
[ -x "$blitzcc.exe" ] && blitzcc="$blitzcc.exe"
"$blitzcc" -plugin-check --write "$out"
