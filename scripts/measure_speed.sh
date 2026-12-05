#!/usr/bin/env bash
# Messlatte fuer das Speed-Update (SPEED.md, Paket S0).
# Misst Bauzeit und EXE-Groesse einiger Programme und laesst den
# Konsolen-Benchmark laufen. Oeffnet keine Fenster: die Programme werden nur
# gebaut (-o), gestartet wird allein der Benchmark.
#
#   scripts/measure_speed.sh [runden]      (Vorgabe: 3 Runden, Median)
#
# BLITZCC ersetzt den Compiler (Vorgabe bin/blitzcc), BIRD den Pfad zur
# BirdDemo (Vorgabe: Blitz3D-Installation unter F:\dev\Blitz3D).
set -u
cd "$(dirname "$0")/.."

BLITZCC="${BLITZCC:-bin/blitzcc}"
ROUNDS="${1:-3}"
OUT="$(mktemp -d)"
trap 'rm -rf "$OUT"' EXIT

BIRD="${BIRD:-/f/dev/Blitz3D/samples/AGore/BirdDemo/BirdDemo.bb}"
printf 'Print "hi"\n' > "$OUT/hello.bb"

progs=("hello:$OUT/hello.bb")
[ -f "$BIRD" ] && progs+=("birddemo:$BIRD")
progs+=("bltzcrft:samples/bltzcrft/bltzcrft.bb" "bloxnballs:samples/bnb/bloxnballs.bb"
        "speed_bench:tests/bench/speed_bench.bb")

median() { sort -n | awk '{a[NR]=$1} END {print a[int((NR+1)/2)]}'; }
now_ms() { date +%s%3N; }

printf '%-12s %10s %12s\n' program "build ms" "exe bytes"
for entry in "${progs[@]}"; do
    name="${entry%%:*}"; src="${entry#*:}"
    times=()
    for _ in $(seq 1 "$ROUNDS"); do
        t0=$(now_ms)
        if ! "$BLITZCC" -q -o "$OUT/$name" "$src" >"$OUT/$name.log" 2>&1; then
            echo "$name: build FAILED (log: $OUT/$name.log)"; cat "$OUT/$name.log"; continue 2
        fi
        times+=($(( $(now_ms) - t0 )))
    done
    exe="$OUT/$name"; [ -f "$exe.exe" ] && exe="$exe.exe"
    printf '%-12s %10s %12s\n' "$name" "$(printf '%s\n' "${times[@]}" | median)" "$(stat -c %s "$exe")"
done

echo
echo "speed_bench (ms, median of $ROUNDS runs):"
bench="$OUT/speed_bench"; [ -f "$bench.exe" ] && bench="$bench.exe"
for _ in $(seq 1 "$ROUNDS"); do "$bench" | tr -d '\r'; done |
    awk '$1 != "check" {v[$1] = v[$1] " " $2} $1 == "check" {c = $2}
         END {for (k in v) print k, v[k]; print "check", c}' |
    while read -r key vals; do
        if [ "$key" = check ]; then echo "  check $vals"; continue; fi
        printf '  %-8s %6s\n' "$key" "$(printf '%s\n' $vals | median)"
    done
