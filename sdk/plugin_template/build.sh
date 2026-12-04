#!/usr/bin/env bash
# Builds the template plugin into plugins/myplugin/ next to test.bb and checks it.
#
#   ./build.sh
#
# Linux: needs gcc. Windows: run in Git Bash; it uses the MinGW of BLTZNXT
# (tools/mingw64) - or use build.bat, which needs nothing else.
# BLTZNXT is found two folders up; set BLTZNXT to point elsewhere.
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
root="${BLTZNXT:-$(cd "$here/../.." && pwd)}"
name=myplugin
out="$here/plugins/$name"   # one folder per plugin, named like the plugin
mkdir -p "$out"
flags=(-std=c99 -O2 -Wall -shared -I "$root/src/compiler")

case "$(uname -s)" in
  MINGW*|MSYS*|CYGWIN*)
    [ -d "$root/tools/mingw64/bin" ] && export PATH="$root/tools/mingw64/bin:$PATH"
    # -static: the plugin needs no MinGW runtime DLL next to the program
    gcc "${flags[@]}" -static "$here/$name.c" -o "$out/$name.dll"
    blitzcc="$root/bin/blitzcc.exe"
    ;;
  Linux)
    gcc "${flags[@]}" -fPIC -fvisibility=hidden "$here/$name.c" -o "$out/$name.so" \
        -Wl,-rpath,'$ORIGIN'   # libraries next to the plugin are found
    blitzcc="$root/bin/blitzcc"
    ;;
  *)
    echo "unsupported system: $(uname -s)" >&2
    exit 1
    ;;
esac

# --write: also write myplugin.bltzplug, the description the compiler and the
# IDE read (they never load the plugin itself)
if [ -x "$blitzcc" ]; then "$blitzcc" -plugin-check --write "$out"; else echo "built: $(ls "$out")"; fi
