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
        HFLAGS="-static"
        # Die Befehle in bb_system.h sind nicht mehr inline (SPEED.md):
        # MilliSecs braucht winmm auch im Pruefstand
        HLIBS="-lwinmm" ;;
    *)
        EXE=""; LIB=".so"
        SHARED="-shared -fPIC"
        HFLAGS=""
        # bb_system.h bindet unter Linux SDL3 ein (Dialoge); seine Befehle sind
        # nicht mehr inline (SPEED.md), also linkt der Pruefstand SDL3 auch
        HLIBS="-lSDL3"
        if [ -d libs/linux/sdl3/include ]; then
            HFLAGS="-I libs/linux/sdl3/include"
            HLIBS="-L libs/linux/sdl3/lib -lSDL3 -Wl,-rpath,$PWD/libs/linux/sdl3/lib"
        fi ;;
esac

rm -rf "$OUT"; mkdir -p "$OUT"
# Freigaben (PL9) nur fuer diesen Durchgang, nie in die des Nutzers
export BLTZNXT_TRUST_FILE="$(cd "$OUT" && (pwd -W 2>/dev/null || pwd))/trusted_plugins.json"

build_plugin() {   # build_plugin <name> [-D...]; EXTRA: Bibliotheken dahinter
    local name=$1; shift
    gcc -std=c99 -Wall -Wextra -Werror $SHARED -fvisibility=hidden -I src/compiler \
        -DPLUGIN_NAME="\"$name\"" "$@" "$SRC/bltztest/bltztest.c" $EXTRA -o "$OUT/$name$LIB"
}

# Eine Abhaengigkeit fuer die Pruefung der Abhaengigkeiten (PL6)
echo 'int bltzdep_zero(void) { return 0; }' > "$OUT/dep.c"
SONAME=""; RPATH=""
# Linux: der Name in DT_NEEDED, und ein Plugin findet Nachbarn nur ueber $ORIGIN
[ -z "$EXE" ] && SONAME="-Wl,-soname,bltzdep$LIB" && RPATH='-Wl,-rpath,$ORIGIN'
gcc $SHARED $SONAME "$OUT/dep.c" -o "$OUT/bltzdep$LIB" && rm "$OUT/dep.c"

if ! build_plugin bltztest \
   || ! build_plugin bltzbadprefix -DBAD_PREFIX \
   || ! build_plugin bltzabifuture -DABI_FUTURE \
   || ! build_plugin bltzabipreview -DABI_PREVIEW \
   || ! build_plugin bltzrefuse -DREFUSE \
   || ! build_plugin bltzwrongname_x \
   || ! build_plugin bltztwin \
   || ! build_plugin bltzclash -DBUILTIN_CLASH -Wno-unused-function \
   || ! build_plugin bltzbadconst -DBAD_CONST_PREFIX \
   || ! build_plugin bltzold -DOLD_LAYOUT \
   || ! build_plugin bltzmarker -DMARKER \
   || ! build_plugin bltzsdl -DSHIP_SDL \
   || ! EXTRA="$OUT/bltzdep$LIB $RPATH" build_plugin bltzneedsdep -DNEEDS_DEP \
   || ! EXTRA="$OUT/bltzdep$LIB" build_plugin bltznorpath -DNEEDS_DEP \
   || ! g++ -std=c++17 -I src/compiler $HFLAGS "$SRC/harness.cpp" -o "$OUT/harness$EXE" $HLIBS; then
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
for p in bltzbadprefix bltzabifuture bltzabipreview bltzrefuse bltzwrongname bltznoplugin bltzbadconst; do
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
# wie in tests/run_tests.sh
DBG=""; [ -n "$BLTZNXT_TEST_DEBUG" ] && DBG="-d"
no_place() { if [ -n "$DBG" ]; then sed -E -e '/^  (in |\.\.\. [0-9]+ more)/d' -e 's/^(Runtime Error: .*) \([^()]+, line [0-9]+\)$/\1/'; else cat; fi; }

plugin_into() {   # plugin_into <ordner> <plugin> [ohne-zusatzdatei]
    mkdir -p "$1/plugins/$2" && cp "$OUT/$2$LIB" "$1/plugins/$2/$2$LIB"
    # bltztest nennt bltztest.txt in ship_files (PL4)
    [ -z "$3" ] && cp "$SRC/bltztest/bltztest.txt" "$1/plugins/$2/"
    write_manifest "$1/plugins/$2"
}

# Die Beschreibungsdatei <name>.bltzplug, wie der Autor sie schreibt (PL8).
# Ohne sie uebergeht blitzcc das Plugin; ein kaputtes Plugin bekommt keine.
write_manifest() {
    "$BLITZCC" -plugin-check --write "$1" > /dev/null
    return 0
}

# compile_case <fall> <ordner> <quelle.bb>: uebersetzt mit -o; stderr des
# Compilers in <fall>.cstderr. Rueckgabe wie blitzcc.
compile_case() {
    local name=$1 dir=$2 bb=$3
    cp "$SRC/bb/$bb" "$dir/"
    "$BLITZCC" $DBG -q "$dir/$bb" -o "$dir/$name" 2> "$dir/$name.cstderr" > /dev/null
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
    diff <(norm "$dir/$name.stderr" "$abs" | no_place) <(sed 's/\r$//' "$exp_err") >> "$dir/$name.diff"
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
    # offscreen (Linux ohne Bildschirm) hat kein Fenster des Systems
    if [ "$SDL_VIDEO_DRIVER" = offscreen ]; then echo "SKIP: plugins/plug_window (offscreen)"; ((SKIP++))
    else compile_run plug_window "$D" plug_window.bb; fi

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
    neg_case neg_plug_const_twin "$C" neg_plug_const_twin.bb "'TestPlugAnswer' is a constant of both plugin \"bltztest\" and plugin \"bltztwin\""

    # Konstanten (PL6). Ein Programm, das nur Konstanten benutzt, braucht das
    # Plugin nicht: es kommt nicht neben die EXE.
    K="$OUT/bb_const"; mkdir -p "$K"; plugin_into "$K" bltztest
    compile_run plug_const "$K" plug_const.bb
    if [ ! -e "$K/bltztest$LIB" ]; then echo "PASS: plugins/const_needs_no_plugin"; ((PASS++))
    else echo "FAIL: plugins/const_needs_no_plugin"; ((FAIL++)); fi
    # Beschreibung der ersten Vorschau: laedt, hat keine Konstanten
    O="$OUT/bb_old"; mkdir -p "$O"
    mkdir -p "$O/plugins/bltzold" && cp "$OUT/bltzold$LIB" "$O/plugins/bltzold/" \
        && cp "$SRC/bltztest/bltztest.txt" "$O/plugins/bltzold/" && write_manifest "$O/plugins/bltzold"
    compile_run plug_old "$O" plug_old.bb

    # has_text <fall> <datei> <text>...: alle Texte muessen in der Datei stehen
    has_text() {
        local name=$1 file=$2; shift 2
        for t in "$@"; do
            if ! grep -qF -- "$t" "$file"; then
                echo "FAIL: plugins/$name (expected: $t)"; cat "$file"; ((FAIL++)); return
            fi
        done
        echo "PASS: plugins/$name"; ((PASS++))
    }

    # -plugin-check (PL6): ein gutes Plugin, Rueckgabe 0
    "$BLITZCC" -plugin-check "$K/plugins/bltztest" > "$OUT/check_ok.txt"; rc=$?
    echo "exit $rc" >> "$OUT/check_ok.txt"
    has_text check_ok "$OUT/check_ok.txt" "prefix TestPlug" "TestPlugAnswer% = 42" \
        "TestPlugHalf# = 0.5" "hooks: load frame unload" "ships bltztest.txt" \
        "bltztest.bltzplug is up to date" "exit 0"
    # Abhaengigkeit fehlt: Name genannt, Rueckgabe 1
    P="$OUT/bb_dep"; mkdir -p "$P/plugins/bltzneedsdep"
    cp "$OUT/bltzneedsdep$LIB" "$SRC/bltztest/bltztest.txt" "$P/plugins/bltzneedsdep/"
    "$BLITZCC" -plugin-check "$P/plugins/bltzneedsdep" > "$OUT/check_missing.txt"; echo "exit $?" >> "$OUT/check_missing.txt"
    has_text check_missing_dep "$OUT/check_missing.txt" "bltzdep$LIB is missing" "exit 1"
    # ... ohne ladbare Bibliothek gibt es keine Beschreibungsdatei, und beim
    # Uebersetzen sagt die Warnung, wie sie entsteht
    compile_case plug_dep_warn "$P" plug_none.bb
    has_text compile_without_manifest "$P/plug_dep_warn.cstderr" "plugin \"bltzneedsdep\" ignored" \
        "no bltzneedsdep.bltzplug" "blitzcc -plugin-check --write"
    # Abhaengigkeit im Ordner, aber nicht in ship_files
    cp "$OUT/bltzdep$LIB" "$P/plugins/bltzneedsdep/"
    "$BLITZCC" -plugin-check "$P/plugins/bltzneedsdep" > "$OUT/check_ship.txt"; echo "exit $?" >> "$OUT/check_ship.txt"
    has_text check_dep_not_shipped "$OUT/check_ship.txt" "bltzdep$LIB is in the plugin folder but not in ship_files" "exit 1"
    # Linux: ohne rpath $ORIGIN findet das Plugin seine Nachbarn nicht
    if [ -z "$EXE" ]; then
        R="$OUT/bb_norpath/plugins/bltznorpath"; mkdir -p "$R"; cp "$OUT/bltznorpath$LIB" "$OUT/bltzdep$LIB" "$R/"
        "$BLITZCC" -plugin-check "$R" > "$OUT/check_rpath.txt"; echo "exit $?" >> "$OUT/check_rpath.txt"
        has_text check_needs_rpath "$OUT/check_rpath.txt" "does not find bltzdep$LIB next to itself" "exit 1"
    fi

    # Bibliothek direkt in plugins/: Warnung statt Stille
    W="$OUT/bb_flat"; mkdir -p "$W/plugins"; cp "$OUT/bltztest$LIB" "$W/plugins/"
    compile_case plug_flat "$W" plug_none.bb
    has_text warn_flat_library "$W/plug_flat.cstderr" "\"bltztest$LIB\"" "is not loaded - put it into plugins/bltztest/"

    # Die Vorlage fuer Plugin-Autoren (sdk/plugin_template) baut mit ihrem
    # eigenen Skript, besteht -plugin-check und laeuft
    T="$OUT/template"; mkdir -p "$T"; cp sdk/plugin_template/myplugin.c sdk/plugin_template/build.sh "$T/"
    if BLTZNXT="$PWD" bash "$T/build.sh" > "$T/build.txt" 2>&1 && grep -qx "OK" <(tr -d '\r' < "$T/build.txt"); then
        cp sdk/plugin_template/test.bb "$T/"
        "$BLITZCC" -q "$T/test.bb" -o "$T/template" 2> "$T/template.cstderr" > /dev/null \
            && run_prog template "$T" || { echo "FAIL: plugins/template (compile)"; cat "$T/template.cstderr"; ((FAIL++)); }
    else
        echo "FAIL: plugins/template (build)"; cat "$T/build.txt"; ((FAIL++))
    fi

    # ---- Beschreibungsdatei (PL8) ------------------------------------------
    #
    # Uebersetzen, +k und -plugin-list fuehren keinen Plugin-Code aus. bltzmarker
    # schreibt beim Laden eine Zeile in die Datei aus BLTZ_MARKER.
    Z="$OUT/bb_marker"; mkdir -p "$Z"
    plugin_into "$Z" bltzmarker
    zabs=$(cd "$Z" && pwd -W 2>/dev/null || pwd)
    mark="$(cd "$OUT" && (pwd -W 2>/dev/null || pwd))/marker.txt"; rm -f "$mark"
    cp "$SRC/bb/plug_basic.bb" "$Z/"
    BLTZ_MARKER="$mark" "$BLITZCC" -q "$Z/plug_basic.bb" -o "$Z/plug_marker" 2> "$Z/c.err" > /dev/null
    BLTZ_MARKER="$mark" BLITZPATH="$zabs" "$BLITZCC" +k > /dev/null
    BLTZ_MARKER="$mark" BLITZPATH="$zabs" "$BLITZCC" -k > /dev/null
    BLTZ_MARKER="$mark" "$BLITZCC" -plugin-list "$Z/plug_basic.bb" > "$Z/list.json"
    if [ ! -e "$mark" ] && [ -f "$Z/plug_marker$EXE" ] && grep -qF '"name":"bltzmarker"' "$Z/list.json"; then
        echo "PASS: plugins/compile_runs_no_plugin_code"; ((PASS++))
    else
        echo "FAIL: plugins/compile_runs_no_plugin_code"; cat "$Z/c.err"; [ -e "$mark" ] && echo "(marker written)"; ((FAIL++))
    fi
    # Gegenprobe: das Programm und -plugin-check laden es wirklich
    (cd "$Z" && BLTZ_MARKER="$mark" "./plug_marker$EXE" > /dev/null 2>&1 < /dev/null)
    BLTZ_MARKER="$mark" "$BLITZCC" -plugin-check "$Z/plugins/bltzmarker" > /dev/null
    if [ "$(grep -c loaded "$mark" 2>/dev/null)" = 2 ]; then echo "PASS: plugins/program_runs_plugin_code"; ((PASS++))
    else echo "FAIL: plugins/program_runs_plugin_code"; cat "$mark" 2>/dev/null; ((FAIL++)); fi

    # Bibliothek neu gebaut, Beschreibungsdatei nicht: uebergangen
    V="$OUT/bb_stale"; mkdir -p "$V"; plugin_into "$V" bltztest
    printf 'x' >> "$V/plugins/bltztest/bltztest$LIB"
    compile_case plug_stale "$V" plug_none.bb
    has_text manifest_stale "$V/plug_stale.cstderr" "plugin \"bltztest\" ignored" \
        "bltztest$LIB has changed since bltztest.bltzplug was written"
    "$BLITZCC" -plugin-check "$V/plugins/bltztest" > "$OUT/check_stale.txt"
    has_text check_manifest_stale "$OUT/check_stale.txt" "bltztest.bltzplug is out of date"
    # Ohne Beschreibungsdatei
    rm "$V/plugins/bltztest/bltztest.bltzplug"
    compile_case plug_nomanifest "$V" plug_none.bb
    has_text manifest_missing "$V/plug_nomanifest.cstderr" "no bltztest.bltzplug"
    "$BLITZCC" -plugin-check "$V/plugins/bltztest" > "$OUT/check_nomanifest.txt"
    has_text check_manifest_missing "$OUT/check_nomanifest.txt" "no bltztest.bltzplug: blitzcc ignores the plugin"
    # Inhalt wird geprueft wie eine Beschreibung aus der Bibliothek
    E="$OUT/bb_edited"; mkdir -p "$E"; plugin_into "$E" bltztest
    sed -i 's/"name": "TestPlugAdd"/"name": "EvilAdd"/' "$E/plugins/bltztest/bltztest.bltzplug"
    compile_case plug_edited "$E" plug_none.bb
    has_text manifest_checked "$E/plug_edited.cstderr" \
        "bltztest.bltzplug: command \"EvilAdd\" does not start with the prefix \"TestPlug\""
    printf '{"bltzplug": 1, "name": ' > "$E/plugins/bltztest/bltztest.bltzplug"
    compile_case plug_badjson "$E" plug_none.bb
    has_text manifest_bad_json "$E/plug_badjson.cstderr" "bltztest.bltzplug is not a valid plugin description"
    # Eine Beschreibungsdatei, die bei einer Signatur luegt, faellt beim Start auf
    F="$OUT/bb_lie"; mkdir -p "$F"; plugin_into "$F" bltztest
    sed -i 's/"params": "a%,b%"/"params": "a%,b%,c%"/' "$F/plugins/bltztest/bltztest.bltzplug"
    printf 'Print TestPlugAdd(1, 2, 3)\n' > "$F/lie.bb"
    if "$BLITZCC" -q "$F/lie.bb" -o "$F/lie" 2> "$F/c.err" > /dev/null; then
        (cd "$F" && "./lie$EXE" > lie.out 2> lie.err < /dev/null)
        has_text manifest_lie_at_start "$F/lie.err" "command TestPlugAdd has changed"
    else
        echo "FAIL: plugins/manifest_lie_at_start (compile)"; cat "$F/c.err"; ((FAIL++))
    fi

    # Auch die Zusatzdateien haben ihren Hash in der Beschreibungsdatei (PL9)
    H="$OUT/bb_shipchanged"; mkdir -p "$H"; plugin_into "$H" bltztest
    echo changed >> "$H/plugins/bltztest/bltztest.txt"
    compile_case plug_shipchanged "$H" plug_none.bb
    has_text manifest_ship_changed "$H/plug_shipchanged.cstderr" "plugin \"bltztest\" ignored" \
        "bltztest.txt has changed since bltztest.bltzplug was written"
    # ... und die SDL von BLTZNXT darf kein Plugin mitbringen
    Q="$OUT/bb_sdl/plugins/bltzsdl"; mkdir -p "$Q"; cp "$OUT/bltzsdl$LIB" "$SRC/bltztest/bltztest.txt" "$Q/"
    "$BLITZCC" -plugin-check "$Q" > "$OUT/check_sdl.txt"; echo "exit $?" >> "$OUT/check_sdl.txt"
    has_text check_ship_sdl "$OUT/check_sdl.txt" "ship_files must not name \"SDL3.dll\"" "exit 1"

    # ---- Freigabe (PL9) ----------------------------------------------------
    #
    # Ein Plugin, das mit einem Projekt kommt (kopiert, nicht hier gebaut),
    # laeuft erst nach -trust-plugin. Eigene, leere Liste: bltztest ist in
    # der des Durchgangs schon freigegeben (plugin_into schreibt mit --write).
    U="$OUT/bb_untrusted"; mkdir -p "$U/plugins"; cp -r "$D/plugins/bltztest" "$U/plugins/"
    UT="$(cd "$OUT" && (pwd -W 2>/dev/null || pwd))/trust_u.json"; rm -f "$UT"
    BLTZNXT_TRUST_FILE="$UT" neg_case neg_plug_untrusted "$U" plug_basic.bb \
        "plugin \"bltztest\" next to the source is not trusted on this computer"
    has_text untrusted_says_how "$U/neg_plug_untrusted.cstderr" "blitzcc -trust-plugin"
    if [ -e "$U/bltztest$LIB" ]; then echo "FAIL: plugins/untrusted_not_copied"; ((FAIL++))
    else echo "PASS: plugins/untrusted_not_copied"; ((PASS++)); fi
    # Ein Programm, das es nicht benutzt, uebersetzt ohne Meldung
    if BLTZNXT_TRUST_FILE="$UT" compile_case plug_untrusted_unused "$U" plug_none.bb \
       && [ ! -s "$U/plug_untrusted_unused.cstderr" ]; then echo "PASS: plugins/untrusted_unused"; ((PASS++))
    else echo "FAIL: plugins/untrusted_unused"; cat "$U/plug_untrusted_unused.cstderr"; ((FAIL++)); fi
    # Die IDE erfaehrt es aus -plugin-list
    BLTZNXT_TRUST_FILE="$UT" "$BLITZCC" -plugin-list "$U/plug_basic.bb" > "$OUT/list_untrusted.json"
    has_text list_untrusted "$OUT/list_untrusted.json" '"name":"bltztest"' '"local":true,"trusted":false'
    # Freigeben: zeigt, was freigegeben wird, und danach laeuft es
    BLTZNXT_TRUST_FILE="$UT" "$BLITZCC" -trust-plugin "$U/plugins/bltztest" > "$OUT/trust.txt"
    echo "exit $?" >> "$OUT/trust.txt"
    has_text trust_plugin "$OUT/trust.txt" "plugin \"bltztest\" 0.1.0" "bltztest$LIB  SHA-256 " \
        "bltztest.txt  SHA-256 " "trusted on this computer" "exit 0"
    BLTZNXT_TRUST_FILE="$UT" compile_run plug_trusted "$U" plug_basic.bb
    # Zuruecknehmen
    BLTZNXT_TRUST_FILE="$UT" "$BLITZCC" -untrust-plugin "$U/plugins/bltztest" > "$OUT/untrust.txt"
    has_text untrust_plugin "$OUT/untrust.txt" "no longer trusted on this computer"
    BLTZNXT_TRUST_FILE="$UT" neg_case neg_plug_untrusted_again "$U" plug_basic.bb "is not trusted on this computer"
    # Die Freigabe gilt den Dateien: ausgetauschte Zusatzdatei samt passend
    # neu geschriebener Beschreibung (wie ein Angreifer sie liefern wuerde)
    # ist wieder nicht freigegeben
    BLTZNXT_TRUST_FILE="$UT" "$BLITZCC" -trust-plugin "$U/plugins/bltztest" > /dev/null
    echo evil >> "$U/plugins/bltztest/bltztest.txt"
    BLTZNXT_TRUST_FILE="$OUT/trust_other.json" "$BLITZCC" -plugin-check --write "$U/plugins/bltztest" > /dev/null
    BLTZNXT_TRUST_FILE="$UT" neg_case neg_plug_swapped "$U" plug_basic.bb "is not trusted on this computer"
    # Uebersetzen mit -plugin-check --write gibt das Plugin frei (der Autor)
    BLTZNXT_TRUST_FILE="$UT" "$BLITZCC" -plugin-check --write "$U/plugins/bltztest" > "$OUT/check_write.txt"
    has_text write_trusts "$OUT/check_write.txt" "wrote bltztest.bltzplug" "trusted on this computer"
    if BLTZNXT_TRUST_FILE="$UT" compile_case plug_written "$U" plug_basic.bb; then echo "PASS: plugins/written_compiles"; ((PASS++))
    else echo "FAIL: plugins/written_compiles"; cat "$U/plug_written.cstderr"; ((FAIL++)); fi
    # Welche Plugins ein Programm benutzt, steht in der Ausgabe - auch fuer die IDE
    "$BLITZCC" "$D/plug_basic.bb" -o "$D/plug_using" 2> /dev/null | tr -d '\r' > "$OUT/using.txt"
    blitzide=1 "$BLITZCC" -q -o "$D/plug_using_ide" "$D/plug_basic.bb" 2> /dev/null | tr -d '\r' > "$OUT/using_ide.txt"
    has_text using_plugins "$OUT/using.txt" "Using plugins: bltztest 0.1.0 (from the project)"
    has_text using_plugins_ide "$OUT/using_ide.txt" "Using plugins: bltztest 0.1.0 (from the project)..."

    # -plugin-list: JSON mit Kurzhilfe und Konstanten (fuer die IDE)
    "$BLITZCC" -plugin-list "$K/plug_const.bb" > "$OUT/list.json"
    has_text plugin_list "$OUT/list.json" '"name":"bltztest"' '"help":"TestPlugAdd(a%,b%)"' \
        '"name":"TestPlugAnswer","type":"%","value":"42"' '"params":"a#,b#?"'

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

    # Installierte Plugins brauchen keine Freigabe (leere Liste)
    I="$OUT/bb_global"; mkdir -p "$I"
    if BLTZNXT_TRUST_FILE="$UT.none" BLITZPATH="$gabs" compile_case plug_global "$I" plug_basic.bb \
       && [ -f "$I/bltztest$LIB" ]; then echo "PASS: plugins/installed_needs_no_trust"; ((PASS++))
    else echo "FAIL: plugins/installed_needs_no_trust"; cat "$I/plug_global.cstderr"; ((FAIL++)); fi
    # Ein Plugin des Projekts, das ein installiertes ueberdeckt: Warnung
    BLITZPATH="$gabs" compile_case plug_shadow "$D" plug_none.bb
    has_text warn_shadow "$D/plug_shadow.cstderr" "plugin \"bltztest\" next to the source" \
        "is used instead of the installed one"
fi

echo "$PASS passed, $FAIL failed, $SKIP skipped"
[ "$FAIL" -eq 0 ]
