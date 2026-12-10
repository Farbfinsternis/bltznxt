#!/usr/bin/env bash
# Builds the Steam plugin (sdk/steam) into plugins/ next to these programs.
#
#   ./build_plugin.sh [sdk folder]      or set STEAMWORKS_SDK
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
sdk="${1:-${STEAMWORKS_SDK:-}}"
if [ -z "$sdk" ]; then
  for d in /d/projects/dev/steamworks_sdk "$HOME/steamworks_sdk"; do
    if [ -f "$d/public/steam/steam_api.h" ]; then sdk="$d"; break; fi
  done
fi
exec bash "$here/../../sdk/steam/build.sh" "$sdk" "$here/plugins/bltzsteam"
