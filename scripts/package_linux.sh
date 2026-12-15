#!/usr/bin/env bash
# ============================================================
# Builds the Linux package of BLTZNXT: compiler, IDE, SDL3, samples.
# Counterpart of scripts/package_release.py (Windows).
#
#   scripts/package_linux.sh            dist/bltznxt-v<version>-linux-x64/ and .tar.gz
#   scripts/package_linux.sh --verify   then check the package on its own
#   scripts/package_linux.sh --no-build do not rebuild ide/dist
#   scripts/package_linux.sh --label test1   test package: bltznxt-v<version>-test1-linux-x64
#
# If the version is already released (tag v<version> on another commit), only
# --label works: a test run would replace the released package in dist/.
#
# Requirements: ./build_linux.sh has run (bin/blitzcc, libs/linux/sdl3,
# libs/linux/sdl3_ttf), ide/ has node_modules (npm install).
# The version is in ide/package.json; blitzcc must report the same (-v).
#
# Layout:
#   bltznxt-v0.11.0-linux-x64/
#     bltznxt-ide            starts the IDE
#     install-desktop.sh     menu entry and desktop icon for the IDE
#     README.txt  DEBUGGING.md  STEAM_GUIDE.md  LICENSES/
#     bin/blitzcc
#     ide/                   Electron with the IDE in resources/app
#     src/compiler/          runtime headers the generated C++ includes
#     src/thirdparty/        stb, dr_mp3, ...
#     libs/linux/            SDL3, SDL3_ttf (headers and shared libraries)
#     samples/friendlyfire/  the sample game
#     samples/netchat/       chat sample for the net commands
#     samples/steam/         samples for the Steam plugin (only .bb)
#     examples/              more examples
#     sdk/plugin_template/   template for plugins, PLUGIN_AUTHORS.md next to sdk/
#     sdk/steam/             source of the Steam plugin; the user builds it (STEAM.md)
#     sdk/licenses/          license texts for the game folder of a user
#     plugins/               plugins for every program (empty, with README.txt)
#
# Unlike the Windows package there is no C++ compiler inside: blitzcc uses the
# system's g++ (build-essential, gcc-c++, base-devel).
# ============================================================
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BUILD=1
VERIFY=0
LABEL=""
while [ $# -gt 0 ]; do
    case "$1" in
        --no-build) BUILD=0 ;;
        --verify)   VERIFY=1 ;;
        --label)    LABEL="${2:-}"; shift
                    [[ "$LABEL" =~ ^[A-Za-z0-9._-]+$ ]] || { echo "--label needs a name (letters, digits, . _ -)" >&2; exit 2; } ;;
        -h|--help)  sed -n '2,38p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
        *) echo "unknown option: $1" >&2; exit 2 ;;
    esac
    shift
done

log()  { echo "$*"; }
fail() { echo "[ERROR] $*" >&2; exit 1; }

VER="$(sed -n 's/.*"version": *"\([^"]*\)".*/\1/p' "$ROOT/ide/package.json" | head -1)"
[ -x "$ROOT/bin/blitzcc" ] || fail "bin/blitzcc missing - run ./build_linux.sh first"
REPORTED="$("$ROOT/bin/blitzcc" -v)"
[[ "$REPORTED" == *"$VER"* ]] || fail "bin/blitzcc reports '$REPORTED', expected $VER - rebuild it"
for lib in sdl3 sdl3_ttf; do
    [ -d "$ROOT/libs/linux/$lib/lib" ] || fail "libs/linux/$lib missing - run ./build_linux.sh first"
done
[ -x "$ROOT/ide/node_modules/electron/dist/electron" ] || fail "ide/node_modules missing - run 'npm install' in ide/"

if [ -z "$LABEL" ]; then
    tag="$(git -C "$ROOT" rev-parse -q --verify "refs/tags/v$VER^{commit}" 2>/dev/null || true)"
    head="$(git -C "$ROOT" rev-parse -q --verify HEAD 2>/dev/null || true)"
    if [ -n "$tag" ] && [ "$tag" != "$head" ]; then
        fail "v$VER is already released from another commit - raise the version in ide/package.json or pass --label <name>"
    fi
fi
NAME_VER="$VER${LABEL:+-$LABEL}"
NAME="bltznxt-v$NAME_VER-linux-x64"
OUT="$ROOT/dist/$NAME"
rm -rf "$OUT"
mkdir -p "$OUT"

# The version is part of the built renderer ("About"): build it fresh
if [ "$BUILD" = 1 ]; then
    log "... vite build (ide)"
    (cd "$ROOT/ide" && npm run build -- --logLevel warn)
fi
[ -f "$ROOT/ide/dist/help/index.json" ] || fail "offline help missing - run 'npm run build' in ide/"
[ -f "$ROOT/ide/dist/index.html" ] || fail "ide/dist missing - run 'npm run build' in ide/"

log "... compiler"
mkdir -p "$OUT/bin" "$OUT/src/compiler"
cp "$ROOT/bin/blitzcc" "$OUT/bin/"
strip "$OUT/bin/blitzcc" 2>/dev/null || true
cp "$ROOT"/src/compiler/*.h "$OUT/src/compiler/"
# Sources of the prebuilt runtime (SPEED.md); not blitzcc.cpp
for f in "$ROOT"/src/compiler/*.cpp; do
    [ "$(basename "$f")" = blitzcc.cpp ] || cp "$f" "$OUT/src/compiler/"
done
cp -r "$ROOT/src/thirdparty" "$OUT/src/"

log "... libraries"
for lib in sdl3 sdl3_ttf; do
    mkdir -p "$OUT/libs/linux/$lib/lib"
    cp -r "$ROOT/libs/linux/$lib/include" "$OUT/libs/linux/$lib/"
    # only the shared libraries, symlinks kept
    cp -a "$ROOT/libs/linux/$lib/lib/"*.so* "$OUT/libs/linux/$lib/lib/"
done

log "... runtime"
# The prebuilt runtime (SPEED.md), built by the package's own blitzcc so its
# stamp matches the package. A user with another g++ gets it rebuilt once.
# The folder is given: otherwise blitzcc would take a matching runtime from the
# user's cache and the package would come without one.
(cd "$OUT" && env -u BLITZPATH BLTZNXT_RUNTIME_DIR="$OUT/libs/runtime" "$OUT/bin/blitzcc" -build-runtime) ||
    fail "blitzcc -build-runtime failed"
[ -f "$OUT/libs/runtime/libbltzrt.a" ] || fail "libs/runtime/libbltzrt.a missing after -build-runtime"

log "... ide"
cp -r "$ROOT/ide/node_modules/electron/dist" "$OUT/ide"
find "$OUT/ide/locales" -name '*.pak' ! -name 'en-US.pak' ! -name 'de.pak' -delete
rm -f "$OUT/ide/resources/default_app.asar"
mv "$OUT/ide/electron" "$OUT/ide/bltznxt-ide"
APP="$OUT/ide/resources/app"
mkdir -p "$APP"
cp -r "$ROOT/ide/dist" "$ROOT/ide/electron" "$ROOT/ide/icons" "$APP/"
cp "$ROOT/ide/electron-main.js" "$APP/"
cat > "$APP/package.json" <<EOF
{
  "name": "bltznxt-ide",
  "version": "$VER",
  "main": "electron-main.js",
  "description": "BLTZNXT IDE"
}
EOF

log "... samples"
mkdir -p "$OUT/samples"
rsync -a --exclude '*.exe' --exclude '*.dll' --exclude 'kenney' --exclude 'roh' --exclude 'astra' \
      --exclude '__pycache__' --exclude '*.pyc' "$ROOT/samples/friendlyfire" "$OUT/samples/"
rsync -a --exclude '*.exe' --exclude '*.dll' --exclude '*.cpp' --exclude '*.log' --exclude '*.txt' \
      --exclude '*.net' "$ROOT/samples/netchat" "$OUT/samples/"
# Only the sources: Valve's library and built programs may lie next to them
mkdir -p "$OUT/samples/steam"
cp "$ROOT"/samples/steam/*.bb "$OUT/samples/steam/"
if [ -d "$ROOT/examples" ]; then
    rsync -a --exclude '*.exe' --exclude '*.dll' --exclude '*.cpp' --exclude '__pycache__' "$ROOT/examples" "$OUT/"
fi

log "... plugin sdk"
# Template and guide (PLUGINS.md, PL7); bltznxt_plugin.h is in src/compiler/,
# where the template finds it (sdk/plugin_template/../..)
mkdir -p "$OUT/sdk" "$OUT/plugins"
rsync -a --exclude 'plugins' --exclude '*.exe' --exclude '*.dll' --exclude '*.so' --exclude 'test' \
      --exclude 'SDL3*' --exclude 'libSDL3*' "$ROOT/sdk/plugin_template" "$OUT/sdk/"
# The Steam plugin as source, file by file: nothing of the SDK may go into the package
mkdir -p "$OUT/sdk/steam"
cp "$ROOT/sdk/steam/bltzsteam.cpp" "$ROOT/sdk/steam/build.sh" "$OUT/sdk/steam/"
chmod +x "$OUT/sdk/steam/build.sh"
# License texts the IDE puts into every game folder (STEAM.md, ST5)
cp -r "$ROOT/sdk/licenses" "$OUT/sdk/"
cp "$ROOT/PLUGIN_AUTHORS.md" "$ROOT/DEBUGGING.md" "$ROOT/STEAM_GUIDE.md" "$OUT/"
cat > "$OUT/plugins/README.txt" <<'EOF'
Plugins for every program
=========================

Put a plugin here as plugins/<name>/, with its library <name>.so (on Windows <name>.dll)
and its description file <name>.bltzplug, for example plugins/myplugin/. blitzcc finds
it for every program; a plugins/ folder next to a program's source comes first. A
library lying directly in this folder is ignored.

blitzcc and the IDE read only the description file and never run plugin code; that
runs only in a program that uses the plugin. A plugin is a program like any other:
install plugins only from people you trust.

Writing plugins: PLUGIN_AUTHORS.md and sdk/plugin_template/ in the package.
EOF

log "... docs"
mkdir -p "$OUT/LICENSES"
cp "$ROOT/LICENSE" "$OUT/LICENSES/BLTZNXT-LICENSE.txt"
cp "$ROOT/src/thirdparty/nlohmann/LICENSE.MIT" "$OUT/LICENSES/nlohmann-json-LICENSE.txt"
cp "$ROOT/libs/linux/sdl3/share/licenses/SDL3/LICENSE.txt" "$OUT/LICENSES/SDL3-LICENSE.txt" 2>/dev/null ||
    cp "$ROOT/build/linux-deps/SDL3-"*/LICENSE.txt "$OUT/LICENSES/SDL3-LICENSE.txt"
cp "$ROOT/libs/linux/sdl3_ttf/share/licenses/SDL3_ttf/LICENSE.txt" "$OUT/LICENSES/SDL3_ttf-LICENSE.txt" 2>/dev/null ||
    cp "$ROOT/build/linux-deps/SDL3_ttf-"*/LICENSE.txt "$OUT/LICENSES/SDL3_ttf-LICENSE.txt"
cp "$ROOT/ide/node_modules/electron/dist/LICENSE" "$OUT/LICENSES/Electron-LICENSE.txt"
if [ -f "$ROOT/ide/node_modules/monaco-editor/LICENSE" ]; then
    cp "$ROOT/ide/node_modules/monaco-editor/LICENSE" "$OUT/LICENSES/monaco-editor-LICENSE.txt"
fi
sed "s/@VERSION@/$NAME_VER/g" "$ROOT/scripts/package_readme_linux.txt" > "$OUT/README.txt"

# Starter: Chromium's sandbox needs a setuid-root helper, which an unpacked
# archive cannot have - then the sandbox is switched off (both settings are
# needed, see ide/start-linux.sh).
cat > "$OUT/bltznxt-ide" <<'EOF'
#!/usr/bin/env bash
# Starts the BLTZNXT IDE. Files given on the command line are opened.
here="$(cd "$(dirname "$(readlink -f "${BASH_SOURCE[0]}")")" && pwd)"
ide="$here/ide/bltznxt-ide"
helper="$here/ide/chrome-sandbox"
if [ ! -u "$helper" ] || [ "$(stat -c %u "$helper")" != "0" ]; then
    export ELECTRON_DISABLE_SANDBOX=1
    exec "$ide" --no-sandbox "$@"
fi
exec "$ide" "$@"
EOF
chmod +x "$OUT/bltznxt-ide"
cp "$ROOT/scripts/install-desktop.sh" "$OUT/install-desktop.sh"
chmod +x "$OUT/install-desktop.sh"

log "Folder: $OUT ($(du -sh "$OUT" | cut -f1))"

# ---------------------------------------------------------------------------
FAILURES=0
check() {   # check <label> <0|1 ok> [detail]
    if [ "$2" = 1 ]; then echo "PASS  $1${3:+  -> $3}"; else echo "FAIL  $1${3:+  -> $3}"; FAILURES=$((FAILURES + 1)); fi
}
if [ "$VERIFY" = 1 ]; then
    # The package on its own: a clean folder, no BLITZPATH, the repository not reachable
    work="$(mktemp -d)"
    # Plugin approvals (PL9) of this check only, never the user's own list
    export BLTZNXT_TRUST_FILE="$work/trusted_plugins.json"
    cp -r "$OUT" "$work/pkg"
    P="$work/pkg"
    run() { (cd "$work" && env -u BLITZPATH -u blitzide PATH=/usr/bin:/bin "$@"); }
    r="$(run "$P/bin/blitzcc" -v || true)"
    check "blitzcc -v reports the version" "$([[ "$r" == *"$VER"* ]] && echo 1 || echo 0)" "$r"
    # The runtime that came with the package fits: no rebuild (SPEED.md)
    r="$(run "$P/bin/blitzcc" -build-runtime 2>&1 || true)"
    check "prebuilt runtime fits without a rebuild" \
        "$([[ "$r" != *"Building runtime"* && "$r" == *"$P/libs/runtime/libbltzrt.a"* ]] && echo 1 || echo 0)" "$r"
    printf 'Print "Hallo aus dem Paket"\r\nEnd\r\n' > "$work/text.bb"
    r="$(run "$P/bin/blitzcc" -q text.bb 2>&1 || true)"
    check "text program compiles" "$([ -x "$work/text" ] && echo 1 || echo 0)" "${r:0:300}"
    if [ -x "$work/text" ]; then
        r="$(run ./text </dev/null 2>&1 || true)"
        check "text program runs" "$([[ "$r" == *"Hallo aus dem Paket"* ]] && echo 1 || echo 0)" "$r"
    fi
    # Debug build (DEBUGGING.md): the package's runtime names file and line
    printf 'Dim feld(3)\r\ni = 4\r\nfeld(i) = 1\r\n' > "$work/fehler.bb"
    r="$(run "$P/bin/blitzcc" -q -d fehler.bb 2>&1 || true)"
    if [ -x "$work/fehler" ]; then r="$(run ./fehler </dev/null 2>&1 || true)"; fi
    check "debug build names file and line" "$([[ "$r" == *"(fehler.bb, line 3)"* ]] && echo 1 || echo 0)" "${r:0:300}"
    check "debugger guide is in the package" "$([ -f "$P/DEBUGGING.md" ] && echo 1 || echo 0)"
    check "Steam guide is in the package" "$([ -f "$P/STEAM_GUIDE.md" ] && echo 1 || echo 0)"
    check "license texts for the game folder are in the package" "$([ -f "$P/sdk/licenses/common/SDL3.txt" ] && [ -f "$P/sdk/licenses/linux/README.txt" ] && echo 1 || echo 0)"
    printf 'Graphics3D 320,240,32,2\r\nc = CreateCamera()\r\ncube = CreateCube()\r\nMoveEntity cube,0,0,5\r\nRenderWorld\r\nFlip\r\nEnd\r\n' > "$work/grafik.bb"
    r="$(run "$P/bin/blitzcc" -q grafik.bb 2>&1 || true)"
    check "3D program compiles and links SDL3" "$([ -x "$work/grafik" ] && echo 1 || echo 0)" "${r:0:300}"
    check "libSDL3.so.0 lies next to the program" "$([ -f "$work/libSDL3.so.0" ] && echo 1 || echo 0)"
    if [ -x "$work/grafik" ]; then
        rc=0; SDL_VIDEO_DRIVER=offscreen run ./grafik </dev/null >/dev/null 2>&1 || rc=$?
        check "3D program runs (offscreen)" "$([ $rc = 0 ] && echo 1 || echo 0)" "exit $rc"
    fi
    lt="$P/samples/friendlyfire/friendlyfire.bb"
    if [ -f "$lt" ]; then
        r="$(cd "$(dirname "$lt")" && env -u BLITZPATH PATH=/usr/bin:/bin blitzide=1 "$P/bin/blitzcc" -q -o "$work/friendlyfire" "$lt" 2>&1 || true)"
        check "Friendly Fire becomes a program (IDE protocol)" "$([ -x "$work/friendlyfire" ] && echo 1 || echo 0)" "$(echo "$r" | tr '\n' '|' | tail -c 300)"
    fi
    # Plugin template: build it with the system's gcc, -plugin-check, run test.bb
    tpl="$work/plugin_template"
    cp -r "$P/sdk/plugin_template" "$tpl"
    r="$(cd "$tpl" && env -u BLITZPATH PATH=/usr/bin:/bin BLTZNXT="$P" bash build.sh 2>&1 || true)"
    check "plugin template builds and passes -plugin-check" \
          "$([ -f "$tpl/plugins/myplugin/myplugin.so" ] && [[ "$r" == *OK* ]] && echo 1 || echo 0)" \
          "$(echo "$r" | tr '\n' '|' | tail -c 300)"
    r="$(cd "$tpl" && env -u BLITZPATH PATH=/usr/bin:/bin "$P/bin/blitzcc" -q test.bb 2>&1 || true)"
    if [ -x "$tpl/test" ]; then
        r="$(cd "$tpl" && ./test </dev/null 2>&1 || true)"
        check "template test.bb runs with the plugin" "$([[ "$r" == *"Hello, BLTZNXT!"* ]] && echo 1 || echo 0)" \
              "$(echo "$r" | tr '\n' '|' | head -c 300)"
    else
        check "template test.bb compiles" 0 "${r:0:300}"
    fi
    # Steam plugin (STEAM.md): nothing of Valve's in the package; with an SDK
    # (STEAMWORKS_SDK) build it and compile a sample, both outside the package.
    # The sample does not run here: it would talk to the user's Steam account.
    r="$(find "$P" -iname 'steam_api*' -o -iname 'libsteam_api*' -o -iname 'steamcmd*')"
    check "no file of Valve's in the package" "$([ -z "$r" ] && echo 1 || echo 0)" "$r"
    if [ -n "${STEAMWORKS_SDK:-}" ]; then
        st="$work/steam"
        cp -r "$P/samples/steam" "$st"
        r="$(run bash "$P/sdk/steam/build.sh" "$STEAMWORKS_SDK" "$st/plugins/bltzsteam" 2>&1 || true)"
        check "Steam plugin builds with the system's gcc" "$([[ "$r" == *OK* ]] && echo 1 || echo 0)" "$(echo "$r" | tr '\n' '|' | tail -c 300)"
        run "$P/bin/blitzcc" -trust-plugin "$st/plugins/bltzsteam" >/dev/null 2>&1 || true
        r="$(run "$P/bin/blitzcc" -q "$st/steam480.bb" 2>&1 || true)"
        check "Steam sample becomes a program" "$([ -x "$st/steam480" ] && [ -f "$st/libsteam_api.so" ] && echo 1 || echo 0)" "${r:0:300}"
    else
        echo "SKIP  building the Steam plugin (STEAMWORKS_SDK not set)"
    fi
    # Menu entry in a throw-away home: points to the package, icon installed
    fakehome="$work/home"; mkdir -p "$fakehome"
    r="$(HOME="$fakehome" XDG_DATA_HOME="$fakehome/.local/share" "$P/install-desktop.sh" --user --no-desktop 2>&1 || true)"
    de="$fakehome/.local/share/applications/bltznxt-ide.desktop"
    ok=0
    if [ -f "$de" ] && grep -q "^Exec=\"$P/bltznxt-ide\" %F$" "$de" \
       && [ -f "$fakehome/.local/share/icons/hicolor/256x256/apps/bltznxt-ide.png" ]; then ok=1; fi
    if [ "$ok" = 1 ] && command -v desktop-file-validate >/dev/null 2>&1; then
        desktop-file-validate "$de" >/dev/null 2>&1 || ok=0
    fi
    check "install-desktop.sh writes a menu entry for the package" "$ok" "$(echo "$r" | tr '\n' '|' | tail -c 300)"
    # The IDE through the starter: still running after 12 s means it came up
    # (a missing library or a sandbox problem ends it within a second)
    rc=0; (cd "$work" && timeout 12 "$P/bltznxt-ide" > "$work/ide.log" 2>&1) || rc=$?
    check "IDE starts through bltznxt-ide (still running after 12 s)" "$([ $rc = 124 ] && echo 1 || echo 0)" \
          "exit $rc $(grep -m1 -E 'FATAL|error while loading' "$work/ide.log" || true)"
    rm -rf "$work"
fi

log "... tar.gz"
TARGET="$ROOT/dist/$NAME.tar.gz"
rm -f "$TARGET"
tar -C "$ROOT/dist" -czf "$TARGET" "$NAME"
(cd "$ROOT/dist" && sha256sum "$NAME.tar.gz" > "$NAME.tar.gz.sha256")
log "Archive: $TARGET ($(du -h "$TARGET" | cut -f1))"
log "SHA-256: $(cut -d' ' -f1 "$TARGET.sha256")"
[ "$FAILURES" = 0 ]
