#!/bin/bash
# Pruefstand des Plugin-Systems (PLUGINS.md). Baut das Test-Plugin bltztest
# (reines C) samt kaputter Varianten und den Pruefstand harness.cpp, der die
# Plugin-Befehle so aufruft wie spaeter der erzeugte Code, und vergleicht
# stdout und stderr jedes Falls mit tests/plugins/cases/<fall>.out/.err.
#
# In den Ausgaben wird der Ordner des Durchgangs zu <DIR>, die Endung der
# Bibliothek (.dll/.so) zu <LIB> und \ zu /; Wagenruecklaeufe fallen weg.
#
# Verwendung:  bash tests/plugins/run_plugin_tests.sh   (aus Projektroot)
# Letzte Zeile: "N passed, M failed, K skipped" (wie tests/net).

PASS=0; FAIL=0; SKIP=0
SRC=tests/plugins
OUT=bin/plugins_test

case "$OSTYPE" in
    msys*|cygwin*|win32*)
        EXE=".exe"; LIB=".dll"
        export PATH="$PWD/tools/mingw64/bin:$PATH"
        SHARED="-shared"
        HFLAGS="-static" ;;
    *)
        EXE=""; LIB=".so"
        SHARED="-shared -fPIC"
        HFLAGS=""
        # bb_system.h bindet unter Linux SDL3 ein (Dialoge); nur der Header wird gebraucht
        [ -d libs/linux/sdl3/include ] && HFLAGS="-I libs/linux/sdl3/include" ;;
esac

rm -rf "$OUT"; mkdir -p "$OUT"

build_plugin() {   # build_plugin <name> [-D...]
    local name=$1; shift
    gcc -std=c99 -Wall -Wextra -Werror $SHARED -fvisibility=hidden -I src/compiler \
        -DPLUGIN_NAME="\"$name\"" "$@" "$SRC/bltztest/bltztest.c" -o "$OUT/$name$LIB"
}

if ! build_plugin bltztest \
   || ! build_plugin bltzbadprefix -DBAD_PREFIX \
   || ! build_plugin bltzabifuture -DABI_FUTURE \
   || ! build_plugin bltzrefuse -DREFUSE \
   || ! build_plugin bltzwrongname_x \
   || ! g++ -std=c++17 -I src/compiler $HFLAGS "$SRC/harness.cpp" -o "$OUT/harness$EXE"; then
    echo "FAIL (plugins): build"
    echo "0 passed, 1 failed, 0 skipped"
    exit 1
fi
# Meldet sich als "bltzwrongname_x", liegt aber als bltzwrongname
mv "$OUT/bltzwrongname_x$LIB" "$OUT/bltzwrongname$LIB"
# Eine Bibliothek ohne bltz_plugin_entry
echo 'int bltz_nothing(void) { return 0; }' > "$OUT/np.c"
gcc $SHARED "$OUT/np.c" -o "$OUT/bltznoplugin$LIB" && rm "$OUT/np.c"

norm() {   # norm <datei> <ordner>
    local dir_fwd=${2//\\//}
    sed -e 's/\r$//' -e 's|\\|/|g' "$1" | sed -e "s|$dir_fwd|<DIR>|g" -e "s|$LIB|<LIB>|g"
}

# run_case <fall> <ordner mit harness> [harness-parameter ...]
run_case() {
    local name=$1 dir=$2; shift 2
    local exp_out="$SRC/cases/$name.out" exp_err="$SRC/cases/$name.err"
    (cd "$dir" && "./harness$EXE" "$@" > "$name.stdout" 2> "$name.stderr"; echo "exit $?" >> "$name.stdout")
    local abs; abs=$(cd "$dir" && pwd -W 2>/dev/null || pwd)
    if diff <(norm "$dir/$name.stdout" "$abs") <(sed 's/\r$//' "$exp_out") > "$dir/$name.diff" \
       && diff <(norm "$dir/$name.stderr" "$abs") <(sed 's/\r$//' "$exp_err") >> "$dir/$name.diff"; then
        echo "PASS: plugins/$name"; ((PASS++))
    else
        echo "FAIL: plugins/$name"; cat "$dir/$name.diff"; ((FAIL++))
    fi
}

run_case basic           "$OUT" basic
run_case fail            "$OUT" fail
run_case missing_plugin  "$OUT" missing_plugin
run_case missing_command "$OUT" missing_command
run_case changed_command "$OUT" changed_command
for p in bltzbadprefix bltzabifuture bltzrefuse bltzwrongname bltznoplugin; do
    run_case "bad_$p" "$OUT" bad "$p"
done

# Programm und Plugin in einem Ordner mit Umlaut (vgl. BUG-201/202)
UML="$OUT/übung"
mkdir -p "$UML" && cp "$OUT/harness$EXE" "$OUT/bltztest$LIB" "$UML/"
run_case basic_umlaut "$UML" basic

# BLTZNXT_PLUGIN_DIR: Programm woanders, Plugin im angegebenen Ordner
mkdir -p "$OUT/elsewhere" && cp "$OUT/harness$EXE" "$OUT/elsewhere/"
plugdir=$(cd "$OUT" && pwd -W 2>/dev/null || pwd)
BLTZNXT_PLUGIN_DIR="$plugdir" run_case plugin_dir "$OUT/elsewhere" basic

echo "$PASS passed, $FAIL failed, $SKIP skipped"
[ "$FAIL" -eq 0 ]
