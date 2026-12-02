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
   || ! build_plugin bltztwin \
   || ! build_plugin bltzclash -DBUILTIN_CLASH -Wno-unused-function \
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

# ---- Ueber den Compiler (PL2) ------------------------------------------------
#
# Echte BLTZNXT-Programme aus tests/plugins/bb/, uebersetzt mit blitzcc. Die
# Plugins liegen wie beim Nutzer in plugins/<name>/ neben der Quelldatei.
# BLITZCC ersetzt den Compiler (Vorgabe bin/blitzcc).
BLITZCC="${BLITZCC:-bin/blitzcc$EXE}"

plugin_into() {   # plugin_into <ordner> <plugin> [ohne-zusatzdatei]
    mkdir -p "$1/plugins/$2" && cp "$OUT/$2$LIB" "$1/plugins/$2/$2$LIB"
    # bltztest nennt bltztest.txt in ship_files (PL4)
    [ -z "$3" ] && cp "$SRC/bltztest/bltztest.txt" "$1/plugins/$2/"
    return 0
}

# compile_case <fall> <ordner> <quelle.bb>: uebersetzt mit -o; stderr des
# Compilers in <fall>.cstderr. Rueckgabe wie blitzcc.
compile_case() {
    local name=$1 dir=$2 bb=$3
    cp "$SRC/bb/$bb" "$dir/"
    "$BLITZCC" -q "$dir/$bb" -o "$dir/$name" 2> "$dir/$name.cstderr" > /dev/null
}

# run_prog <fall> <ordner>: Programm laufen lassen und wie run_case
# vergleichen; gibt es <fall>.cerr, muss der Compiler genau das gemeldet haben
run_prog() {
    local name=$1 dir=$2
    local exp_out="$SRC/cases/$name.out" exp_err="$SRC/cases/$name.err"
    (cd "$dir" && "./$name$EXE" > "$name.stdout" 2> "$name.stderr" < /dev/null; echo "exit $?" >> "$name.stdout")
    local abs; abs=$(cd "$dir" && pwd -W 2>/dev/null || pwd)
    : > "$dir/$name.diff"
    if [ -f "$SRC/cases/$name.cerr" ]; then
        diff <(norm "$dir/$name.cstderr" "$abs") <(sed 's/\r$//' "$SRC/cases/$name.cerr") >> "$dir/$name.diff"
    fi
    diff <(norm "$dir/$name.stdout" "$abs") <(sed 's/\r$//' "$exp_out") >> "$dir/$name.diff"
    diff <(norm "$dir/$name.stderr" "$abs") <(sed 's/\r$//' "$exp_err") >> "$dir/$name.diff"
    if [ ! -s "$dir/$name.diff" ]; then
        echo "PASS: plugins/$name"; ((PASS++))
    else
        echo "FAIL: plugins/$name"; cat "$dir/$name.diff"; ((FAIL++))
    fi
}

# compile_run <fall> <ordner> <quelle.bb>
compile_run() {
    if compile_case "$1" "$2" "$3"; then run_prog "$1" "$2"
    else echo "FAIL: plugins/$1 (compile)"; cat "$2/$1.cstderr"; ((FAIL++)); fi
}

# neg_case <fall> <ordner> <quelle.bb> <text>: muss mit <text> abgelehnt werden
neg_case() {
    local name=$1 dir=$2 bb=$3 text=$4
    if compile_case "$name" "$dir" "$bb"; then
        echo "FAIL: plugins/$name (compiled, expected an error)"; ((FAIL++))
    elif grep -qF -- "$text" "$dir/$name.cstderr"; then
        echo "PASS: plugins/$name"; ((PASS++))
    else
        echo "FAIL: plugins/$name (expected: $text)"; cat "$dir/$name.cstderr"; ((FAIL++))
    fi
}

if [ ! -x "$BLITZCC" ]; then
    echo "SKIP: plugins/compiler ($BLITZCC missing)"; ((SKIP++))
else
    # Ein Ordner mit bltztest
    D="$OUT/bb"; mkdir -p "$D"; plugin_into "$D" bltztest
    compile_run plug_basic "$D" plug_basic.bb
    compile_run plug_fail  "$D" plug_fail.bb
    # Banks und eigene Handles (PL3)
    for n in plug_bank plug_bad_bank plug_bad_handle plug_wrong_kind plug_freed; do
        compile_run "$n" "$D" "$n.bb"
    done
    # Das Plugin liegt danach neben dem Programm, samt seinen ship_files
    if [ -f "$D/bltztest$LIB" ] && [ -f "$D/bltztest.txt" ]; then echo "PASS: plugins/copied_beside"; ((PASS++))
    else echo "FAIL: plugins/copied_beside"; ((FAIL++)); fi

    # Hook `frame` und bltz.window (PL4). plug_window oeffnet ein kleines Fenster.
    compile_run plug_frames "$D" plug_frames.bb
    compile_run plug_window "$D" plug_window.bb

    # -o in einen anderen Ordner; das Programm laeuft von woanders gestartet
    mkdir -p "$OUT/bb_out/sub"
    if "$BLITZCC" -q "$D/plug_frames.bb" -o "$OUT/bb_out/sub/plug_frames" 2> "$OUT/bb_out/c.err" > /dev/null; then
        (cd "$OUT" && "./bb_out/sub/plug_frames$EXE" > bb_out/r.out 2> bb_out/r.err < /dev/null; echo "exit $?" >> bb_out/r.out)
        if [ -f "$OUT/bb_out/sub/bltztest$LIB" ] && [ -f "$OUT/bb_out/sub/bltztest.txt" ] \
           && diff <(sed 's/\r$//' "$OUT/bb_out/r.out") <(sed 's/\r$//' "$SRC/cases/plug_frames.out") > /dev/null; then
            echo "PASS: plugins/output_elsewhere"; ((PASS++))
        else
            echo "FAIL: plugins/output_elsewhere"; cat "$OUT/bb_out/r.out" "$OUT/bb_out/r.err"; ((FAIL++))
        fi
    else
        echo "FAIL: plugins/output_elsewhere (compile)"; cat "$OUT/bb_out/c.err"; ((FAIL++))
    fi

    # Fehlt eine Datei aus ship_files, scheitert das Bauen mit klarer Meldung
    S="$OUT/bb_noship"; mkdir -p "$S"; plugin_into "$S" bltztest noship
    neg_case neg_plug_noship "$S" plug_frames.bb "plugin \"bltztest\": cannot copy bltztest.txt next to the program"
    neg_case neg_plug_arity    "$D" neg_plug_arity.bb    "Not enough parameters for 'TestPlugAdd'"
    neg_case neg_plug_function "$D" neg_plug_function.bb "Function 'TestPlugAdd' has the same name as a command of plugin \"bltztest\""

    # Programm ohne sein Plugin
    M="$OUT/bb_missing"; mkdir -p "$M"
    cp "$D/plug_basic$EXE" "$M/plug_missing$EXE"
    for l in "$D"/*SDL3*; do [ -e "$l" ] && cp "$l" "$M/"; done   # SDL ja, Plugin nein
    run_prog plug_missing "$M"

    # Kaputtes Plugin im Ordner: Warnung, ein Programm ohne Plugins uebersetzt
    B="$OUT/bb_broken"; mkdir -p "$B"; plugin_into "$B" bltzbadprefix
    compile_run plug_broken "$B" plug_none.bb

    # Zusammenstoesse sind erst ein Fehler, wenn der Befehl benutzt wird
    C="$OUT/bb_conflict"; mkdir -p "$C"
    plugin_into "$C" bltztest; plugin_into "$C" bltztwin; plugin_into "$C" bltzclash
    neg_case neg_plug_twin    "$C" neg_plug_twin.bb    "'TestPlugAdd' is a command of both plugin \"bltztest\" and plugin \"bltztwin\""
    neg_case neg_plug_builtin "$C" neg_plug_builtin.bb "'TextureWidth' of plugin \"bltzclash\" has the same name as a built-in command"
    compile_run plug_conflict_unused "$C" plug_none.bb

    # +k und -k nennen die Plugins von BLTZNXT (hier ueber BLITZPATH)
    G="$OUT/global"; plugin_into "$G" bltztest
    gabs=$(cd "$G" && pwd -W 2>/dev/null || pwd)
    kplus=$(BLITZPATH="$gabs" "$BLITZCC" +k | tr -d '\r')
    kminus=$(BLITZPATH="$gabs" "$BLITZCC" -k | tr -d '\r')
    if grep -qx 'TestPlugAdd ( a,b )' <<< "$kplus" && grep -qxF 'TestPlugMul# ( a#[,b#] )' <<< "$kplus" \
       && grep -qxF 'TestPlugLog msg$' <<< "$kplus" && grep -qx 'TestPlugEcho' <<< "$kminus"; then
        echo "PASS: plugins/list_commands"; ((PASS++))
    else
        echo "FAIL: plugins/list_commands"; grep TestPlug <<< "$kplus"; ((FAIL++))
    fi
fi

echo "$PASS passed, $FAIL failed, $SKIP skipped"
[ "$FAIL" -eq 0 ]
