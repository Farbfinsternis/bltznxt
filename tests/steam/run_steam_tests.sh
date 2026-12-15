#!/bin/bash
# Tests of the Steam plugin (sdk/steam) that need no Steam account: building it,
# the checks of the build scripts, and every command without Steam.
#
#   bash tests/steam/run_steam_tests.sh [sdk folder]    (from the project root)
#
# Needs the Steamworks SDK, which is not in the repository (STEAM.md); without
# it everything is skipped. Never starts Steam, except with STEAM_INIT=1, which
# is meant for systems without a Steam client: SteamInit must fail cleanly.
# Last line: "N passed, M failed, K skipped" (like tests/net).

PASS=0; FAIL=0; SKIP=0
check() {   # check <name> <0 = ok>
    if [ "$2" -eq 0 ]; then echo "PASS $1"; PASS=$((PASS+1)); else echo "FAIL $1"; FAIL=$((FAIL+1)); fi
}
finish() { echo "$PASS passed, $FAIL failed, $SKIP skipped"; [ "$FAIL" -eq 0 ]; exit; }

SDK="${1:-${STEAMWORKS_SDK:-}}"
if [ -z "$SDK" ]; then
    for d in /d/projects/dev/steamworks_sdk /mnt/d/projects/dev/steamworks_sdk "$HOME/steamworks_sdk"; do
        if [ -f "$d/public/steam/steam_api_flat.h" ]; then SDK="$d"; break; fi
    done
fi
if [ ! -f "$SDK/public/steam/steam_api_flat.h" ]; then
    echo "SKIP no Steamworks SDK"; SKIP=1; finish
fi

OUT=bin/steam_test
rm -rf "$OUT"; mkdir -p "$OUT/run/plugins"
case "$OSTYPE" in
    msys*|cygwin*|win32*) EXE=".exe"; WIN=1 ;;
    *) EXE=""; WIN=0 ;;
esac
# Trust only for this run, never in the user's list
export BLTZNXT_TRUST_FILE="$(cd "$OUT" && (pwd -W 2>/dev/null || pwd))/trusted_plugins.json"

# --- build scripts ---
mkdir -p "$OUT/old/public/steam" "$OUT/none"
touch "$OUT/old/public/steam/steam_api_flat.h"
printf 'Welcome\nv1.64 11th March 2026\nv1.63 x\n' > "$OUT/old/Readme.txt"

STEAMWORKS_SDK= bash sdk/steam/build.sh "$OUT/none" "$OUT/x" 2>&1 | grep -q "SDK not found"
check "build.sh: no SDK" $?
bash sdk/steam/build.sh "$OUT/old" "$OUT/x" 2>&1 | grep -q "1.64 is too old: 1.65"
check "build.sh: old SDK" $?

bash sdk/steam/build.sh "$SDK" "$OUT/run/plugins/bltzsteam" > "$OUT/build.log" 2>&1 && tail -1 "$OUT/build.log" | grep -q '^OK'
check "build.sh: builds the plugin" $?
! grep -qi 'warning' "$OUT/build.log"
check "build.sh: no warnings" $?

if [ "$WIN" = 1 ]; then
    bat() { MSYS_NO_PATHCONV=1 cmd.exe /c "$(cygpath -w sdk/steam/build.bat)" "$@" 2>&1; }
    STEAMWORKS_SDK= bat "$(cygpath -w "$OUT/none")" "$(cygpath -w "$OUT/x")" | grep -q "SDK not found"
    check "build.bat: no SDK" $?
    bat "$(cygpath -w "$OUT/old")" "$(cygpath -w "$OUT/x")" | grep -q "v1.64 is too old: 1.65"
    check "build.bat: old SDK" $?
    bat "$(cygpath -w "$SDK")" "$(cygpath -aw "$OUT/bat dir/bltzsteam")" | tr -d '\r' | tail -1 | grep -q '^OK'
    check "build.bat: builds the plugin" $?
fi
[ ! -e "$OUT/x" ]
check "nothing written without a usable SDK" $?

# --- every command without Steam ---
cp tests/steam/no_steam.bb "$OUT/run/"
bin/blitzcc$EXE -q -o "$OUT/run/no_steam" "$OUT/run/no_steam.bb" > "$OUT/cc.log" 2>&1
check "no_steam: compiles" $?
(cd "$OUT/run" && timeout 60 ./no_steam$EXE) 2> "$OUT/err.txt" | tr -d '\r' > "$OUT/out.txt"
diff tests/steam/no_steam.expected "$OUT/out.txt"
check "no_steam: output" $?
[ ! -s "$OUT/err.txt" ]
check "no_steam: nothing on stderr" $?

# --- wrong values are runtime errors, with and without Steam ---
wrong() {   # wrong <name> <call> <message>
    printf 'Print %s\nPrint "not reached"\n' "$2" > "$OUT/run/$1.bb"
    bin/blitzcc$EXE -q -o "$OUT/run/$1" "$OUT/run/$1.bb" > "$OUT/cc.log" 2>&1 &&
        (cd "$OUT/run" && timeout 60 ./$1$EXE) > "$OUT/$1.txt" 2>&1
    grep -q "$3" "$OUT/$1.txt" && ! grep -q "not reached" "$OUT/$1.txt"
    check "$1" $?
}
wrong wrong_scores_mode 'SteamGetScores("B", 3)' "SteamGetScores: mode must be"
wrong wrong_keyboard_mode 'SteamKeyboard(0, 0, 1, 1, 4)' "SteamKeyboard: mode must be"
wrong wrong_bank 'SteamCloudWriteBank("f", 12345)' "Bank does not exist"

# The program must use every command of the plugin
missing=""
for c in $(grep -o 'CMD("Steam[A-Za-z]*"' sdk/steam/bltzsteam.cpp | cut -d'"' -f2); do
    grep -q "\b$c\b" tests/steam/no_steam.bb || missing="$missing $c"
done
[ -z "$missing" ] || echo "not called:$missing"
[ -z "$missing" ]
check "no_steam: calls every command" $?

if [ "${STEAM_INIT:-0}" = 1 ]; then
    (cd "$OUT/run" && timeout 60 ./no_steam$EXE init) 2>/dev/null | tr -d '\r' > "$OUT/init.txt"
    sed -e 's/^error: .*/init 0\nreason given 1/' tests/steam/no_steam.expected | diff - "$OUT/init.txt"
    check "SteamInit without a Steam client" $?
else
    echo "SKIP SteamInit without a Steam client (STEAM_INIT=1)"; SKIP=$((SKIP+1))
fi

# --- started by the IDE or not (BLTZNXT_STEAM_APPID) ---
# With a stand-in for Valve's library: the real SteamRestart would start a game.
# It has every function the plugin imports; two of them say what they were asked.
S="$OUT/start"; P="$S/plugins/bltzsteam"
mkdir -p "$S/plugins"; cp -r "$OUT/run/plugins/bltzsteam" "$S/plugins/"; cp tests/steam/start.bb "$S/"
if [ "$WIN" = 1 ]; then
    BINTOOLS="$(pwd)/tools/mingw64/bin/"; LIB=steam_api64.dll
    [ -x "${BINTOOLS}objdump.exe" ] || BINTOOLS=""
    names="$("${BINTOOLS}objdump" -p "$P/bltzsteam.dll" | grep -o '\bSteam\(API\|Internal\)_[A-Za-z_0-9]*' | sort -u)"
else
    BINTOOLS=""; LIB=libsteam_api.so
    names="$(nm -D --undefined-only "$P/bltzsteam.so" | grep -o '\bSteam\(API\|Internal\)_[A-Za-z_0-9]*' | sort -u)"
fi
{
    echo '#include <stdio.h>'; echo '#include <stdlib.h>'
    for n in $names; do
        case $n in
            SteamAPI_RestartAppIfNecessary) echo "int $n(unsigned id) { printf(\"asked for a restart of %u\\n\", id); fflush(stdout); return 1; }" ;;
            SteamAPI_InitFlat) echo "int $n(char *err) { const char *id = getenv(\"SteamAppId\"); printf(\"init with app %s\\n\", id ? id : \"none\"); fflush(stdout); return 1; }" ;;
            *) echo "void *$n(void) { return 0; }" ;;
        esac
    done
} > "$S/stub.c"
PATH="${BINTOOLS:+$BINTOOLS:}$PATH" gcc -shared -fPIC -o "$P/$LIB" "$S/stub.c" > "$OUT/cc.log" 2>&1 &&
    bin/blitzcc$EXE -plugin-check --write "$P" >> "$OUT/cc.log" 2>&1 &&
    bin/blitzcc$EXE -q -o "$S/start" "$S/start.bb" >> "$OUT/cc.log" 2>&1
rc=$?; [ $rc -eq 0 ] || cat "$OUT/cc.log"
check "start: compiles with the stand-in" $rc
start() {   # start <name> <expected> <argument> [variable]
    (cd "$S" && env -u SteamAppId -u SteamGameId -u BLTZNXT_STEAM_APPID ${4:+"BLTZNXT_STEAM_APPID=$4"} timeout 60 ./start$EXE $3) 2>&1 | tr -d '\r' > "$OUT/start.txt"
    printf "$2" | diff - "$OUT/start.txt"
    check "start: $1" $?
}
# Only if the stand-in really is the one next to the program
if [ $rc -eq 0 ] && cmp -s "$P/$LIB" "$S/$LIB"; then
    start "without the IDE SteamRestart asks Steam" 'asked for a restart of 1234\nrestarted by Steam\n' ""
    start "in the IDE it does not, SteamInit takes the app of the project" 'init with app 777\ninit 0\n' "" 777
    start "in the IDE the app ID in the program comes first" 'init with app 480\ninit 0\n' own 777
    start "in the IDE without an app ID in the project" 'init with app none\ninit 0\n' "" 0
else
    check "start: the stand-in is next to the program" 1
fi

# --- the samples compile ---
for f in samples/steam/*.bb; do
    cp "$f" "$OUT/run/"
    bin/blitzcc$EXE -q -o "$OUT/run/sample" "$OUT/run/$(basename "$f")" > "$OUT/cc.log" 2>&1
    rc=$?   # before the next $(...), which would replace $?
    [ $rc -eq 0 ] || cat "$OUT/cc.log"
    check "$(basename "$f"): compiles" $rc
done

finish
