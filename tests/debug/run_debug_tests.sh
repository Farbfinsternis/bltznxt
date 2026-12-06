#!/bin/bash
# Debug-Bau (blitzcc -d, DEBUGGER.md): Laufzeitfehler mit Datei, Zeile und
# Aufrufliste; am Ende der Debugger selbst (run_dap_tests.js).
# Aufruf aus dem Projektordner: bash tests/debug/run_debug_tests.sh
#
# <name>.expected haelt stdout, stderr und Exit-Code fest, Zeilenenden zaehlen
# nicht. Jedes Programm wird zusaetzlich ohne -d gebaut: dort darf kein Ort
# stehen (Entscheidung 5), und vom Debug-Bau darf nichts im Programm sein.

case "$OSTYPE" in
    msys*|cygwin*|win32*) EXE=".exe" ;;
    *)                    EXE="" ;;
esac
BLITZCC="bin/blitzcc$EXE"
OUT=bin/debug; mkdir -p "$OUT"
PASS=0; FAIL=0; SKIP=0
ok()  { echo "PASS: debug/$1"; ((PASS++)); }
bad() { echo "FAIL: debug/$1"; ((FAIL++)); }

run() { # Programm -> stdout, dann stderr, dann Exit-Code
    local rc
    timeout 60 "$1" </dev/null >"$OUT/out.txt" 2>"$OUT/err.txt"; rc=$?
    # Wie tief der Stapel reicht, haengt vom System ab
    { cat "$OUT/out.txt"; sed -E 's/\.\.\. [0-9]{4,} more/... many more/' "$OUT/err.txt"; echo "exit $rc"; } | tr -d '\r'
}

for f in tests/debug/*.bb; do
    name=$(basename "$f" .bb)
    [ "$1" ] && [ "$1" != "$name" ] && continue
    if ! "$BLITZCC" -q -d "$f" -o "$OUT/$name"; then bad "$name (compile)"; continue; fi
    actual=$(run "$OUT/$name$EXE")
    if [ "$actual" = "$(tr -d '\r' < "tests/debug/$name.expected")" ]; then ok "$name"
    else bad "$name"; diff <(tr -d '\r' < "tests/debug/$name.expected") <(echo "$actual") | head -8; fi
done

# Release: dieselbe Meldung ohne Ort, und kein Name aus dem Quelltext in der EXE
if [ -z "$1" ]; then
    "$BLITZCC" -q tests/debug/include.bb -o "$OUT/include_release"
    if run "$OUT/include_release$EXE" | grep -qx "Runtime Error: Object does not exist" &&
       ! grep -aq "tueren.bb\|Oeffne" "$OUT/include_release$EXE"; then ok "release ohne Ort"
    else bad "release ohne Ort"; fi

    # Aus der IDE: "Programm erstellen" (-o) nie mit Marken, auch mit -d
    blitzide=1 "$BLITZCC" -q -d -o "$OUT/include_ide" tests/debug/include.bb >/dev/null
    if [ -f "$OUT/include_ide$EXE" ] && ! grep -aq "tueren.bb" "$OUT/include_ide$EXE"; then ok "IDE -o ohne Marken"
    else bad "IDE -o ohne Marken"; fi
    # F5 (ohne -o) mit Marken
    if blitzide=1 "$BLITZCC" -q -d tests/debug/include.bb 2>&1 | grep -q "does not exist (teile/tueren.bb, line 4)"; then
        ok "IDE-Lauf mit Ort"
    else bad "IDE-Lauf mit Ort"; fi
fi

# Der Debugger selbst: Haltepunkte, Schritte, Anhalten (braucht Node)
if [ -z "$1" ]; then
    if command -v node >/dev/null; then
        dap=$(node tests/debug/run_dap_tests.js); sed '$d' <<< "$dap"
        if [[ "$(tail -1 <<< "$dap")" =~ ^Result:\ ([0-9]+)\ passed,\ ([0-9]+)\ failed ]]; then
            ((PASS += BASH_REMATCH[1])); ((FAIL += BASH_REMATCH[2]))
        else bad "dap (runner)"; fi
    else echo "SKIP: debug/dap (node not found)"; ((SKIP++)); fi
fi

echo "Result: $PASS passed, $FAIL failed, $SKIP skipped"
[ $FAIL -eq 0 ]
