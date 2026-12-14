#!/bin/bash
# BlitzNext Test Runner
# Kompiliert alle test_*.bb und neg_*.bb; Exit-Code 0 = alle erwartet PASS.
# Verwendung: bash tests/run_tests.sh   (aus Projektroot ausführen)
#
# Eine .expected-Datei muss CRLF-Zeilenenden haben: die Programme geben CRLF aus,
# und verglichen wird Zeichen fuer Zeichen. Eine mit LF geschriebene Datei faellt
# durch, obwohl das Protokoll erwartet und tatsaechlich gleich anzeigt.

# Graphics-Modus 0 und 1 sind Vollbild wie im Original (BUG-208); die Tests
# bleiben im Fenster und halten ohne Fokus nicht an.
export BLTZNXT_WINDOWED=1
# Net-Befehle (bb_net.h): Sockets an 127.0.0.1 binden. Das bleibt auf dem Rechner
# und ruft keine Firewall-Abfrage hervor.
export BLTZNXT_NET_BIND=127.0.0.1

# Windows (Git-Bash) oder Linux (LINUX_PORT.md, L6). Unter Linux heissen die
# Programme ohne .exe, und sie schreiben LF statt CRLF: die .expected-Dateien
# (CRLF, siehe oben) werden dort ohne \r verglichen.
case "$OSTYPE" in
    msys*|cygwin*|win32*) EXE=".exe"; expected_text() { cat "$1"; } ;;
    *)                    EXE="";     expected_text() { tr -d '\r' < "$1"; } ;;
esac
BLITZCC="bin/blitzcc$EXE"

# BLTZNXT_TEST_DEBUG=1: alle Programme im Debug-Bau (blitzcc -d, DEBUGGER.md).
# Laufzeitfehler nennen dort Datei, Zeile und Aufrufliste; die Erwartungen
# gelten ohne, den Ort prueft tests/debug/.
DBG=""; [ -n "$BLTZNXT_TEST_DEBUG" ] && DBG="-d"
export BLTZNXT_TEST_DEBUG
no_place() { if [ -n "$DBG" ]; then sed -E -e '/^  (in |\.\.\. [0-9]+ more)/d' -e 's/^(Runtime Error: .*) \([^()]+, line [0-9]+\)$/\1/'; else cat; fi; }

PASS=0; FAIL=0; SKIP=0

# Tests mit bekannten pre-existing Bugs (nicht Refactor-Scope):
KNOWN_FAIL=""

# Unter Linux pruefen diese Tests etwas, das es dort nicht gibt oder das anders
# ausfaellt (LINUX_PORT.md, L6, mit Begruendung je Test). Sie zaehlen dort als
# SKIP; unter Windows laufen sie wie immer.
if [ -z "$EXE" ]; then
    KNOWN_FAIL="$KNOWN_FAIL
        test_bug122_systemproperty test_bug202_umlaut_dateien test_bug210_execfile test_m27_dir
        test_3d_klang
        test_bug139_fontwidth test_bug139_standardschrift test_bug227_loadfont_dateiname test_m43_fonts
        test_bug195_movie test_bug216_midi test_bug235_playmusic_einmal
        test_3d16_mirror test_3d16_sprite test_bug142_blending test_bug191_nebel test_bug148_turnentity"
    # Ohne Bildschirm (SDL_VIDEO_DRIVER=offscreen) gibt es weder VSync noch Grafikmodi
    [ "$SDL_VIDEO_DRIVER" = offscreen ] &&
        KNOWN_FAIL="$KNOWN_FAIL test_bug178_flip_fenster test_bug195_klein test_bug213_16bit_modi"
fi

# ---- Positive Tests ----
for f in tests/test_*.bb; do
    name=$(basename "$f" .bb)

    # Überspringe bekannte pre-existing Failures
    if [[ "$KNOWN_FAIL" == *"$name"* ]]; then
        echo "SKIP (known pre-existing bug): $f"
        ((SKIP++))
        continue
    fi

    if "$BLITZCC" $DBG "$f" -o bin/"$name" -q 2>/dev/null; then
        # Optionaler Output-Vergleich wenn .expected existiert
        if [ -f "tests/${name}.expected" ]; then
            # Optional Umgebungsvariablen nur fuer diesen Test: .env, je Zeile NAME=WERT
            run_env=()
            [ -f "tests/${name}.env" ] && mapfile -t run_env < <(tr -d '\r' < "tests/${name}.env")
            # Optional Programmargumente: .args, je Zeile ein Argument (darf Leerzeichen enthalten)
            run_args=()
            [ -f "tests/${name}.args" ] && mapfile -t run_args < <(tr -d '\r' < "tests/${name}.args")
            actual=$(env "${run_env[@]}" bin/"${name}$EXE" "${run_args[@]}" </dev/null 2>bin/"${name}".stderr)
            expected=$(expected_text "tests/${name}.expected")
            # Optional auch die Laufzeitmeldung: .expected_stderr haelt fest,
            # was auf stderr steht, ohne die [GL]-/[shader]-Diagnosezeilen
            # (BUG-170). Zeilenenden zaehlen hier nicht.
            stderr_ok=1
            if [ -f "tests/${name}.expected_stderr" ]; then
                actual_err=$(grep -v '^\[' bin/"${name}".stderr | tr -d '\r' | no_place)
                [ "$actual_err" = "$(tr -d '\r' < "tests/${name}.expected_stderr")" ] || stderr_ok=0
            fi
            if [ $stderr_ok -eq 0 ]; then
                echo "FAIL (stderr mismatch): $f"
                echo "  expected: $(cat "tests/${name}.expected_stderr" | head -3)"
                echo "  actual:   $(echo "$actual_err" | head -3)"
                ((FAIL++))
            elif [ "$actual" = "$expected" ]; then
                echo "PASS: $f"
                ((PASS++))
            else
                echo "FAIL (output mismatch): $f"
                echo "  expected: $(echo "$expected" | head -3)"
                echo "  actual:   $(echo "$actual"   | head -3)"
                ((FAIL++))
            fi
        else
            echo "PASS (compile only): $f"
            ((PASS++))
        fi
    else
        echo "FAIL (compile error): $f"
        ((FAIL++))
    fi
done

# ---- Negativtests ----
# Ein Negativtest muss fehlschlagen. Liegt zusaetzlich eine .expected_err vor,
# muss die Diagnose auch woertlich stimmen - Datei, Zeile, Spalte, Text. Das
# ist die einzige Art, ein Zeilen-Mapping (WEAK-13) ueberhaupt zu pruefen.
for f in tests/neg_*.bb; do
    [ -f "$f" ] || continue
    name=$(basename "$f" .bb)
    actual_err=$("$BLITZCC" "$f" -o bin/tmp_neg -q 2>&1 >/dev/null)
    if [ $? -eq 0 ]; then
        echo "FAIL (should have errored): $f"
        ((FAIL++))
        continue
    fi
    if [ -f "tests/${name}.expected_err" ]; then
        expected_err=$(expected_text "tests/${name}.expected_err")
        if [ "$actual_err" = "$expected_err" ]; then
            echo "PASS (expected error + message): $f"
            ((PASS++))
        else
            echo "FAIL (diagnostic mismatch): $f"
            echo "  expected: $expected_err"
            echo "  actual:   $actual_err"
            ((FAIL++))
        fi
    else
        echo "PASS (expected error): $f"
        ((PASS++))
    fi
done

# ---- Mehrprozess-Tests der Net-Befehle (tests/net/) ----
# Ausgabe erst sammeln, dann zeigen: "tee /dev/stderr" oeffnet unter Git Bash
# eine umgeleitete Logdatei neu und leert sie dabei
net_out=$(bash tests/net/run_net_tests.sh); echo "$net_out"
net_result=$(tail -1 <<< "$net_out")
net_re="([0-9]+) passed, ([0-9]+) failed, ([0-9]+) skipped"
if [[ "$net_result" =~ $net_re ]]; then
    ((PASS += BASH_REMATCH[1])); ((FAIL += BASH_REMATCH[2])); ((SKIP += BASH_REMATCH[3]))
else
    echo "FAIL (net runner): $net_result"; ((FAIL++))
fi

# ---- Debug-Bau: Laufzeitfehler mit Ort (tests/debug/, DEBUGGER.md) ----
dbg_out=$(bash tests/debug/run_debug_tests.sh); echo "$dbg_out"
dbg_result=$(tail -1 <<< "$dbg_out")
if [[ "$dbg_result" =~ $net_re ]]; then
    ((PASS += BASH_REMATCH[1])); ((FAIL += BASH_REMATCH[2])); ((SKIP += BASH_REMATCH[3]))
else
    echo "FAIL (debug runner): $dbg_result"; ((FAIL++))
fi

# ---- Plugin-System (tests/plugins/, PLUGINS.md) ----
plug_out=$(bash tests/plugins/run_plugin_tests.sh); echo "$plug_out"
plug_result=$(tail -1 <<< "$plug_out")
if [[ "$plug_result" =~ $net_re ]]; then
    ((PASS += BASH_REMATCH[1])); ((FAIL += BASH_REMATCH[2])); ((SKIP += BASH_REMATCH[3]))
else
    echo "FAIL (plugin runner): $plug_result"; ((FAIL++))
fi

# ---- Programm-Icon und Versionsangaben (blitzcc -icon/-version, ide/PLAN.md P9) ----
# Das Programm muss bauen und laufen (die Laufzeit setzt das Icon aus dem PNG);
# unter Windows muessen Versionsangaben und Icon in der EXE stehen.
res_out=bin/res_icon_app
if "$BLITZCC" -q -icon tests/assets/app_icon.png -version 1.2.3 -product 'Res Test' \
        -company 'BLTZNXT "Tests"' -copyright '(c) 2026' tests/res_icon_app.bb -o "$res_out" \
    && "./$res_out$EXE"; then
    if [ -n "$EXE" ]; then
        res_info=$(powershell.exe -NoProfile -ExecutionPolicy Bypass -File tests/res_info.ps1 "$res_out.exe" | tr -d '\r')
        if [ "$res_info" = '1.2.3|Res Test|BLTZNXT "Tests"|(c) 2026|1' ]; then
            echo "PASS (icon + version info): tests/res_icon_app.bb"; ((PASS++))
        else
            echo "FAIL (icon + version info): tests/res_icon_app.bb -> $res_info"; ((FAIL++))
        fi
    else
        echo "PASS (icon, window): tests/res_icon_app.bb"; ((PASS++))
    fi
else
    echo "FAIL (build/run with -icon): tests/res_icon_app.bb"; ((FAIL++))
fi
# ICO mit BMP-Eintraegen: Windows baut sie als Icon der EXE ein, die anderen
# Systeme nehmen den groessten Eintrag als Fenster-Icon
if "$BLITZCC" -q -icon tests/assets/app_icon_bmp.ico tests/res_icon_app.bb -o bin/res_icon_ico \
    && ./bin/res_icon_ico$EXE; then
    echo "PASS (icon from .ico): tests/res_icon_app.bb"; ((PASS++))
else
    echo "FAIL (build/run with -icon .ico): tests/res_icon_app.bb"; ((FAIL++))
fi
# Falsche Angaben brechen mit Meldung ab
if "$BLITZCC" -q -icon tests/res_icon_app.bb tests/res_icon_app.bb -o bin/tmp_res 2>/dev/null ||
   "$BLITZCC" -q -version 1.x tests/res_icon_app.bb -o bin/tmp_res 2>/dev/null; then
    echo "FAIL (bad -icon/-version accepted)"; ((FAIL++))
else
    echo "PASS (bad -icon/-version rejected)"; ((PASS++))
fi

# ---- Programmstart ueber blitzcc (IDE-Modus, nur Windows) ----
# blitzcc legt das Programm in ein Job-Objekt (host.h): endet blitzcc - auch
# durch "Stop" der IDE -, endet das Programm mit. Was das Programm selbst per
# ExecFile startet, gehoert nicht dazu und laeuft weiter.
if [ -n "$EXE" ]; then
    win() { MSYS2_ARG_CONV_EXCL='*' "$@"; }
    running() { win tasklist /FI "IMAGENAME eq $1" /NH 2>/dev/null | grep -qi "$1"; }
    blitzide=1 "$BLITZCC" -q tests/res_job_child.bb >/dev/null 2>&1 &
    cc_pid=$!
    for _ in $(seq 1 300); do running res_job_child.exe && break; sleep 0.3; done
    if running res_job_child.exe; then
        win taskkill /PID "$(cat /proc/$cc_pid/winpid)" /F >/dev/null 2>&1   # nur blitzcc, ohne /T
        wait $cc_pid 2>/dev/null
        sleep 1
        if running res_job_child.exe; then
            echo "FAIL (program outlives blitzcc): tests/res_job_child.bb"; ((FAIL++))
            win taskkill /IM res_job_child.exe /F >/dev/null 2>&1
        else
            echo "PASS (program ends with blitzcc): tests/res_job_child.bb"; ((PASS++))
        fi
    else
        echo "FAIL (program did not start): tests/res_job_child.bb"; ((FAIL++))
        kill $cc_pid 2>/dev/null; wait $cc_pid 2>/dev/null
    fi

    rm -f tests/res_exec_out.txt
    blitzide=1 "$BLITZCC" -q tests/res_execfile_survives.bb >/dev/null 2>&1
    for _ in $(seq 1 40); do
        [ -f tests/res_exec_out.txt ] && [ "$(stat -c %s tests/res_exec_out.txt)" -gt 100 ] && break
        sleep 0.25
    done
    if [ -f tests/res_exec_out.txt ] && [ "$(stat -c %s tests/res_exec_out.txt)" -gt 100 ]; then
        echo "PASS (ExecFile outlives program and blitzcc): tests/res_execfile_survives.bb"; ((PASS++))
    else
        echo "FAIL (ExecFile ended with the program): tests/res_execfile_survives.bb"; ((FAIL++))
    fi
    # ping schreibt noch etwa 2 s: aufraeumen, sobald die Datei frei ist
    for _ in $(seq 1 40); do rm -f tests/res_exec_out.txt 2>/dev/null && break; sleep 0.25; done
fi

echo ""
echo "Result: $PASS passed, $FAIL failed, $SKIP skipped"
[ $FAIL -eq 0 ]
