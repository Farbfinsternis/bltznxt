#!/bin/bash
# Baut das Download-Paket des Netchat-Tests (KONZEPT.md, Paket C6), nur lokal:
#   dist/netchat-test-1/netchat.zip und netchat.zip.sha256
# Inhalt: netchat.exe, SDL3.dll, SDL3_ttf.dll, LIESMICH.txt, README.txt und,
# sobald vorhanden, die Bilder smartscreen.png und firewall.png aus diesem
# Ordner. Veroeffentlicht wird nichts; das ZIP laedt der Nutzer auf bltznxt.com
# hoch (nicht auf GitHub).
#
# Verwendung (aus dem Projektordner):  bash samples/netchat/paket.sh [name]
set -e
name="${1:-netchat-test-1}"
src=samples/netchat
out="dist/$name"
stage="$out/netchat"
rm -rf "$out"
mkdir -p "$stage"

bin/blitzcc.exe "$src/netchat.bb" -o "$stage/netchat" -q
for f in LIESMICH.txt README.txt; do
    sed 's/\r$//; s/$/\r/' "$src/$f" > "$stage/$f"      # CRLF fuer den Editor
done
for f in smartscreen.png firewall.png; do
    if [ -f "$src/$f" ]; then cp "$src/$f" "$stage/"; else echo "Hinweis: $src/$f fehlt noch"; fi
done
ls "$stage"

powershell -NoProfile -Command "Compress-Archive -Path '$stage' -DestinationPath '$out/netchat.zip' -Force"
( cd "$out" && sha256sum netchat.zip > netchat.zip.sha256 && cat netchat.zip.sha256 )
