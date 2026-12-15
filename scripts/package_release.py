#!/usr/bin/env python
"""Baut das Windows-Paket von BLTZNXT: Compiler, IDE, Toolchain, Bibliotheken.

    py scripts/package_release.py            baut dist/bltznxt-v<Version>-win64/ und die ZIP
    py scripts/package_release.py --no-zip   nur den Ordner
    py scripts/package_release.py --verify   danach das Paket pruefen (uebersetzt und startet Programme)
    py scripts/package_release.py --no-build ide/dist nicht neu bauen (sonst: npm run build)
    py scripts/package_release.py --label test1   Testpaket: bltznxt-v<Version>-test1-win64

Ist die Version schon veroeffentlicht (Tag v<Version> auf einem anderen Commit), geht es nur
mit --label: sonst ersetzte ein Testlauf das veroeffentlichte Paket in dist/.

Voraussetzungen: bin/blitzcc.exe ist gebaut (build_windows.bat oder die Zeile im
README), ide/ hat node_modules (npm install), die MinGW-Toolchain liegt unter
tools/mingw64.

Die Version steht in ide/package.json; blitzcc muss dieselbe melden (-v).

Aufbau des Pakets:

    bltznxt-v0.6.5-win64/
      BLTZNXT IDE.bat         startet die IDE
      README.txt  DEBUGGING.md  STEAM_GUIDE.md  LICENSES/
      bin/                    blitzcc.exe und seine DLLs, SDL3
      ide/                    die IDE (Electron): BLTZNXT IDE.exe, resources/app
      src/compiler/           die Laufzeit-Header, die das erzeugte C++ einbindet
      src/thirdparty/         stb, dr_mp3, ...
      libs/                   SDL3, SDL3_ttf
      tools/mingw64/          g++ - auf das Noetige verkleinert
      samples/friendlyfire/     das Beispielspiel (Quelltexte und Daten)
      samples/netchat/          Chat-Beispiel fuer die Net-Befehle
      samples/steam/            Beispiele fuer das Steam-Plugin (nur .bb)
      examples/               weitere Beispiele
      sdk/plugin_template/    Vorlage fuer Plugins (PL7), PLUGIN_AUTHORS.md daneben
      sdk/steam/              Quelltext des Steam-Plugins; gebaut wird es beim Nutzer (STEAM.md)
      sdk/licenses/           Lizenztexte fuer den Spielordner eines Nutzers
      plugins/                Plugins fuer alle Programme (leer, mit README.txt)

blitzcc findet Toolchain, Header und Bibliotheken relativ zu seinem eigenen Ort
(bin/..), die IDE findet blitzcc unter ../bin neben sich - deshalb laeuft das
Paket aus jedem Ordner.
"""

import argparse
import fnmatch
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TOOLS = ROOT / "tools" / "mingw64"
GCC_VER = "14.2.0"
TRIPLE = "x86_64-w64-mingw32"


def log(msg):
    print(msg, flush=True)


def version():
    return json.loads((ROOT / "ide" / "package.json").read_text(encoding="utf-8"))["version"]


def released_elsewhere(ver):
    """Der Tag v<ver> existiert und zeigt nicht auf den ausgecheckten Commit."""
    def rev(name):
        r = subprocess.run(["git", "-c", "safe.directory=*", "rev-parse", "-q", "--verify", name + "^{commit}"],
                           cwd=ROOT, capture_output=True, text=True)
        return r.stdout.strip() if r.returncode == 0 else ""
    tag = rev(f"refs/tags/v{ver}")
    return bool(tag) and tag != rev("HEAD")


def copy_tree(src, dst, ignore=None):
    if not src.exists():
        raise SystemExit(f"fehlt: {src}")
    shutil.copytree(src, dst, ignore=ignore, dirs_exist_ok=True)


def copy_file(src, dst):
    if not src.exists():
        raise SystemExit(f"fehlt: {src}")
    dst.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(src, dst)


def ignore_patterns(*patterns):
    def ignore(_dir, names):
        return [n for n in names if any(fnmatch.fnmatch(n.lower(), p.lower()) for p in patterns)]
    return ignore


# ---------------------------------------------------------------------------
# Bausteine
# ---------------------------------------------------------------------------

def add_compiler(out):
    bin_out = out / "bin"
    for name in ["blitzcc.exe", "libgcc_s_seh-1.dll", "libstdc++-6.dll", "libwinpthread-1.dll",
                 "SDL3.dll", "SDL3_ttf.dll"]:
        copy_file(ROOT / "bin" / name, bin_out / name)
    # Laufzeit-Header (das erzeugte C++ bindet sie ein) und Drittbibliotheken
    for header in (ROOT / "src" / "compiler").glob("*.h"):
        copy_file(header, out / "src" / "compiler" / header.name)
    # Quellen der fertig uebersetzten Laufzeit (SPEED.md); blitzcc.cpp nicht
    for source in (ROOT / "src" / "compiler").glob("*.cpp"):
        if source.name != "blitzcc.cpp":
            copy_file(source, out / "src" / "compiler" / source.name)
    copy_tree(ROOT / "src" / "thirdparty", out / "src" / "thirdparty")


def add_runtime(out):
    """Die fertig uebersetzte Laufzeit (SPEED.md): das Paket bringt sie mit,
    der Nutzer wartet nie auf sie. Gebaut vom blitzcc und g++ des Pakets selbst,
    damit der Stempel genau zu diesem Paket passt. Der Ort ist fest vorgegeben:
    sonst naehme blitzcc eine passende Laufzeit aus dem Zwischenspeicher des
    Nutzers, und im Paket fehlte sie."""
    env = {k: v for k, v in os.environ.items() if k.upper() not in ("BLITZPATH", "BLITZIDE")}
    env["BLTZNXT_RUNTIME_DIR"] = str(out / "libs" / "runtime")
    env["PATH"] = os.path.join(os.environ.get("SystemRoot", r"C:\Windows"), "System32")
    r = run([str(out / "bin" / "blitzcc.exe"), "-build-runtime"], out, env, timeout=900)
    lib = out / "libs" / "runtime" / "libbltzrt.a"
    if r.returncode != 0 or not lib.exists():
        raise SystemExit(f"blitzcc -build-runtime ist fehlgeschlagen:\n{r.stdout}\n{r.stderr}")


def add_libs(out):
    ignore = ignore_patterns("*.md", "cmake", "pkgconfig", "*.pc")
    for lib in ("sd3", "sdl3_ttf"):
        base = ROOT / "libs" / lib
        target = out / "libs" / lib
        copy_file(base / "LICENSE.txt", target / "LICENSE.txt")
        copy_tree(base / TRIPLE, target / TRIPLE, ignore=ignore)


def add_toolchain(out):
    """g++ ohne alles, was BLTZNXT nicht braucht (clang, gdb, python, cmake, ...)."""
    t = out / "tools" / "mingw64"
    # Treiber, Assembler, Linker; windres fuer Icon und Versionsangaben (blitzcc -icon/-version)
    # ar packt die fertige Laufzeit (blitzcc -build-runtime, SPEED.md)
    for name in ["g++.exe", "gcc.exe", "as.exe", "ld.exe", "windres.exe", "ar.exe"]:
        copy_file(TOOLS / "bin" / name, t / "bin" / name)
    # Bibliotheken der Programme im Treiberordner (winpthread, iconv, ...)
    for dll in (TOOLS / "bin").glob("*.dll"):
        if dll.name.lower() in ("libwinpthread-1.dll", "libgcc_s_seh-1.dll", "libstdc++-6.dll",
                                "libiconv-2.dll", "libintl-8.dll", "libzstd.dll", "zlib1.dll"):
            copy_file(dll, t / "bin" / dll.name)
    # Uebersetzer, Linkerhelfer und deren DLLs; cc1 ist der C-Praeprozessor, den windres ruft
    lx = f"libexec/gcc/{TRIPLE}/{GCC_VER}"
    for name in ["cc1plus.exe", "cc1.exe", "collect2.exe", "lto-wrapper.exe", "liblto_plugin.dll"]:
        copy_file(TOOLS / lx / name, t / lx / name)
    for dll in (TOOLS / lx).glob("*.dll"):
        copy_file(dll, t / lx / dll.name)
    # die "mingw"-Unterordner: Assembler/Linker, Header, Import-Bibliotheken
    for name in ["as.exe", "ld.exe"]:
        copy_file(TOOLS / TRIPLE / "bin" / name, t / TRIPLE / "bin" / name)
    for dll in (TOOLS / TRIPLE / "bin").glob("*.dll"):
        copy_file(dll, t / TRIPLE / "bin" / dll.name)
    copy_tree(TOOLS / TRIPLE / "include", t / TRIPLE / "include")
    copy_tree(TOOLS / TRIPLE / "lib", t / TRIPLE / "lib")
    # libgcc.a und Verwandte liegen in <triple>/<gcc-version> ...
    copy_tree(TOOLS / TRIPLE / GCC_VER, t / TRIPLE / GCC_VER)
    # ... die C++-Laufzeit im obersten lib/ (dort liegt auch viel LLVM, das nicht mit soll)
    for pattern in ("libstdc++*.a", "libsupc++.a", "libgcc_s.a", "libatomic*", "libgomp.*",
                    "libquadmath*", "libssp*"):
        for lib in (TOOLS / "lib").glob(pattern):
            copy_file(lib, t / "lib" / lib.name)
    # GCC-eigene Dateien (crt, libgcc, Intrinsics) und die C++-Standardbibliothek
    copy_tree(TOOLS / "lib" / "gcc" / TRIPLE / GCC_VER, t / "lib" / "gcc" / TRIPLE / GCC_VER)
    copy_tree(TOOLS / "include" / "c++", t / "include" / "c++")
    # Lizenzen der Toolchain
    for name in ["version_info.txt"]:
        if (TOOLS / name).exists():
            copy_file(TOOLS / name, t / name)


def add_ide(out):
    """Electron mit der IDE unter resources/app; nur Englisch und Deutsch."""
    electron = ROOT / "ide" / "node_modules" / "electron" / "dist"
    ide = out / "ide"
    copy_tree(electron, ide, ignore=ignore_patterns("*.pdb"))
    # Sprachdateien: die IDE ist englisch, Deutsch kommt als Zweitsprache
    locales = ide / "locales"
    for pak in locales.glob("*.pak"):
        if pak.stem not in ("en-US", "de"):
            pak.unlink()
    default_app = ide / "resources" / "default_app.asar"
    if default_app.exists():
        default_app.unlink()
    (ide / "electron.exe").rename(ide / "BLTZNXT IDE.exe")

    app = ide / "resources" / "app"
    if not (ROOT / "ide" / "dist" / "index.html").exists():
        raise SystemExit("ide/dist fehlt - erst 'npm run build' in ide/")
    if not (ROOT / "ide" / "dist" / "help" / "index.json").is_file():
        raise SystemExit("ide/dist/help fehlt - erst 'npm run build' in ide/")
    copy_tree(ROOT / "ide" / "dist", app / "dist")
    copy_tree(ROOT / "ide" / "electron", app / "electron")
    copy_file(ROOT / "ide" / "electron-main.js", app / "electron-main.js")
    pkg = json.loads((ROOT / "ide" / "package.json").read_text(encoding="utf-8"))
    (app / "package.json").write_text(json.dumps({
        "name": pkg["name"],
        "version": pkg["version"],
        "main": pkg["main"],
        "description": "BLTZNXT IDE",
    }, indent=2) + "\n", encoding="utf-8")
    # Monaco steckt im Bundle; seine Lizenz gehoert dazu
    monaco = ROOT / "ide" / "node_modules" / "monaco-editor" / "LICENSE"
    if monaco.exists():
        copy_file(monaco, out / "LICENSES" / "monaco-editor-LICENSE.txt")


def add_samples(out):
    lt = ROOT / "samples" / "friendlyfire"
    copy_tree(lt, out / "samples" / "friendlyfire",
              ignore=ignore_patterns("*.exe", "*.dll", "kenney", "roh", "astra", "__pycache__", "*.pyc"))
    copy_tree(ROOT / "samples" / "netchat", out / "samples" / "netchat",
              ignore=ignore_patterns("*.exe", "*.dll", "*.cpp", "*.log", "*.txt", "*.net", "*.md"))
    # Nur die Quelltexte: daneben liegen Valves DLL und gebaute Programme
    for bb in sorted((ROOT / "samples" / "steam").glob("*.bb")):
        copy_file(bb, out / "samples" / "steam" / bb.name)
    if (ROOT / "examples").exists():
        copy_tree(ROOT / "examples", out / "examples",
                  ignore=ignore_patterns("*.exe", "*.dll", "*.cpp", "__pycache__"))


PLUGINS_README = """Plugins for every program
=========================

Put a plugin here as plugins/<name>/, with its library <name>.dll (on Linux <name>.so)
and its description file <name>.bltzplug, for example plugins/myplugin/. blitzcc finds
it for every program; a plugins/ folder next to a program's source comes first. A
library lying directly in this folder is ignored.

blitzcc and the IDE read only the description file and never run plugin code; that
runs only in a program that uses the plugin. A plugin is a program like any other:
install plugins only from people you trust.

Writing plugins: PLUGIN_AUTHORS.md and sdk/plugin_template/ in the package.
"""


def add_plugins(out):
    """Plugin-SDK (PLUGINS.md, PL7): Vorlage, Autoren-Doku, leerer plugins/-Ordner.
    Der Header bltznxt_plugin.h liegt mit den anderen unter src/compiler/; die
    Vorlage findet ihn dort ueber ihren Ort (sdk/plugin_template/../..)."""
    copy_tree(ROOT / "sdk" / "plugin_template", out / "sdk" / "plugin_template",
              ignore=ignore_patterns("plugins", "*.exe", "*.dll", "*.so", "test", "SDL3*"))
    # Steam-Plugin als Quelltext, einzeln genannt: aus dem SDK darf nichts ins Paket
    for name in ("bltzsteam.cpp", "build.bat", "build.sh"):
        copy_file(ROOT / "sdk" / "steam" / name, out / "sdk" / "steam" / name)
    # Lizenztexte, die die IDE in jeden Spielordner legt (STEAM.md, ST5)
    copy_tree(ROOT / "sdk" / "licenses", out / "sdk" / "licenses")
    copy_file(ROOT / "PLUGIN_AUTHORS.md", out / "PLUGIN_AUTHORS.md")
    (out / "plugins").mkdir(parents=True, exist_ok=True)
    (out / "plugins" / "README.txt").write_text(PLUGINS_README, encoding="utf-8", newline="\r\n")


def add_docs(out, ver):
    copy_file(ROOT / "DEBUGGING.md", out / "DEBUGGING.md")
    copy_file(ROOT / "STEAM_GUIDE.md", out / "STEAM_GUIDE.md")
    (out / "LICENSES").mkdir(parents=True, exist_ok=True)
    copy_file(ROOT / "LICENSE", out / "LICENSES" / "BLTZNXT-LICENSE.txt")
    copy_file(ROOT / "src" / "thirdparty" / "nlohmann" / "LICENSE.MIT", out / "LICENSES" / "nlohmann-json-LICENSE.txt")
    copy_file(ROOT / "libs" / "sd3" / "LICENSE.txt", out / "LICENSES" / "SDL3-LICENSE.txt")
    copy_file(ROOT / "libs" / "sdl3_ttf" / "LICENSE.txt", out / "LICENSES" / "SDL3_ttf-LICENSE.txt")
    for src, name in [(ROOT / "ide" / "node_modules" / "electron" / "dist" / "LICENSE", "Electron-LICENSE.txt")]:
        if src.exists():
            copy_file(src, out / "LICENSES" / name)
    gcc_docs = TOOLS / "share" / "doc" / "gcc"
    for lic in ("COPYING3", "COPYING.RUNTIME"):
        for hit in list(TOOLS.rglob(lic))[:1]:
            copy_file(hit, out / "LICENSES" / f"GCC-{lic}.txt")
    template = (ROOT / "scripts" / "package_readme.txt").read_text(encoding="utf-8")
    (out / "README.txt").write_text(template.replace("@VERSION@", ver), encoding="utf-8", newline="\r\n")
    (out / "BLTZNXT IDE.bat").write_text(
        '@echo off\r\nstart "" "%~dp0ide\\BLTZNXT IDE.exe" %*\r\n', encoding="ascii")


# ---------------------------------------------------------------------------
# Pruefen
# ---------------------------------------------------------------------------

def run(cmd, cwd, env, timeout=300):
    return subprocess.run(cmd, cwd=cwd, env=env, capture_output=True, text=True, timeout=timeout)


def verify(out):
    """Das Paket allein, ohne das Repository: uebersetzen und starten."""
    blitzcc = out / "bin" / "blitzcc.exe"
    # Sauberes Umfeld: nur Windows im PATH, kein BLITZPATH, ein fremder Arbeitsordner
    env = {k: v for k, v in os.environ.items() if k.upper() not in ("BLITZPATH", "BLITZIDE")}
    env["PATH"] = os.path.join(os.environ.get("SystemRoot", r"C:\Windows"), "System32")
    work = Path(tempfile.mkdtemp(prefix="bltznxt-verify-"))
    # Freigaben von Plugins (PL9) nur fuer diese Pruefung, nie in die des Nutzers
    env["BLTZNXT_TRUST_FILE"] = str(work / "trusted_plugins.json")
    failures = 0

    def check(label, ok, detail=""):
        nonlocal failures
        log(f"{'PASS' if ok else 'FAIL'}  {label}{'  -> ' + detail if detail else ''}")
        if not ok:
            failures += 1

    r = run([str(blitzcc), "-v"], work, env)
    check("blitzcc -v meldet die Version", version() in r.stdout, r.stdout.strip())

    # Die mitgebrachte Laufzeit passt: blitzcc baut sie nicht neu (SPEED.md)
    r = run([str(blitzcc), "-build-runtime"], work, env)
    expected = str(out / "libs" / "runtime" / "libbltzrt.a")
    check("fertige Laufzeit passt ohne Neubau",
          r.returncode == 0 and "Building runtime" not in r.stdout and
          os.path.normcase(expected) in os.path.normcase(r.stdout), r.stdout.strip())

    (work / "text.bb").write_text('Print "Hallo aus dem Paket"\r\nEnd\r\n', encoding="ascii")
    r = run([str(blitzcc), "-q", "text.bb"], work, env)
    exe = work / "text.exe"
    check("Textprogramm uebersetzt", r.returncode == 0 and exe.exists(), (r.stdout + r.stderr).strip()[:400])
    if exe.exists():
        r = run([str(exe)], work, env, timeout=30)
        check("Textprogramm laeuft", "Hallo aus dem Paket" in r.stdout, r.stdout.strip())

    # Debug-Bau (DEBUGGING.md): die Laufzeit des Pakets nennt Datei und Zeile
    (work / "fehler.bb").write_text('Dim feld(3)\r\ni = 4\r\nfeld(i) = 1\r\n', encoding="ascii")
    r = run([str(blitzcc), "-q", "-d", "fehler.bb"], work, env)
    exe = work / "fehler.exe"
    if exe.exists():
        r = run([str(exe)], work, env, timeout=30)
    check("Debug-Bau nennt Datei und Zeile", "(fehler.bb, line 3)" in r.stderr, (r.stdout + r.stderr).strip()[:400])
    check("Anleitung zum Debugger liegt dabei", (out / "DEBUGGING.md").exists())
    check("Anleitung zu Steam liegt dabei", (out / "STEAM_GUIDE.md").exists())
    lic = out / "sdk" / "licenses"
    check("Lizenztexte fuer den Spielordner liegen dabei",
          all((lic / n).exists() for n in ("common/BLTZNXT.txt", "common/SDL3.txt", "windows/README.txt", "windows/FreeType.txt")))

    (work / "grafik.bb").write_text(
        'Graphics3D 320, 240, 32, 2\r\nc = CreateCamera()\r\ncube = CreateCube()\r\n'
        'MoveEntity cube, 0, 0, 5\r\nRenderWorld\r\nFlip\r\nEnd\r\n', encoding="ascii")
    r = run([str(blitzcc), "-q", "grafik.bb"], work, env)
    check("3D-Programm uebersetzt und bindet SDL3", r.returncode == 0 and (work / "grafik.exe").exists(),
          (r.stdout + r.stderr).strip()[:400])
    check("SDL3.dll liegt neben dem Programm", (work / "SDL3.dll").exists())

    # Das Beispielspiel: Quelle -> Code (ohne g++), dann mit g++ im IDE-Protokoll
    lt = out / "samples" / "friendlyfire" / "friendlyfire.bb"
    if lt.exists():
        env_ide = dict(env, blitzide="1")
        r = run([str(blitzcc), "-q", "-c", str(lt)], lt.parent, env_ide)
        check("Friendly Fire: Pruefung im IDE-Protokoll (Include-Kette)", r.returncode == 0 and "Generating C++..." in r.stdout,
              r.stdout.replace("\r\n", " | ").strip()[:300])
        r = run([str(blitzcc), "-q", "-o", str(work / "friendlyfire.exe"), str(lt)], lt.parent, env_ide, timeout=600)
        check("Friendly Fire wird zu einem Programm", r.returncode == 0 and (work / "friendlyfire.exe").exists(),
              r.stdout.replace("\r\n", " | ").strip()[-300:])

    # Plugin-Vorlage: mit dem gcc des Pakets bauen, -plugin-check, test.bb laufen lassen
    tpl = work / "plugin_template"
    copy_tree(out / "sdk" / "plugin_template", tpl)
    r = run(["cmd", "/c", str(tpl / "build.bat")], tpl, dict(env, BLTZNXT=str(out)))
    check("Plugin-Vorlage baut und besteht -plugin-check",
          r.returncode == 0 and (tpl / "plugins" / "myplugin" / "myplugin.dll").exists() and "OK" in r.stdout,
          (r.stdout + r.stderr).replace("\r\n", " | ").strip()[-300:])
    r = run([str(blitzcc), "-q", "test.bb"], tpl, env)
    exe = tpl / "test.exe"
    if r.returncode == 0 and exe.exists():
        r = run([str(exe)], tpl, env, timeout=30)
        check("test.bb der Vorlage laeuft mit dem Plugin", r.returncode == 0 and "Hello, BLTZNXT!" in r.stdout,
              (r.stdout + r.stderr).replace("\r\n", " | ").strip()[:300])
    else:
        check("test.bb der Vorlage uebersetzt", False, (r.stdout + r.stderr).strip()[:300])

    # Steam-Plugin (STEAM.md): nichts von Valve im Paket; mit SDK (STEAMWORKS_SDK)
    # bauen und ein Beispiel uebersetzen, beides ausserhalb des Pakets. Das
    # Beispiel laeuft hier nicht: es spraeche mit dem Steam-Konto des Nutzers.
    valve = [p.name for p in out.rglob("*") if p.name.lower().startswith(("steam_api", "libsteam_api", "steamcmd"))]
    check("keine Datei von Valve im Paket", not valve, ", ".join(valve))
    sdk = os.environ.get("STEAMWORKS_SDK")
    if sdk:
        st = work / "steam"
        copy_tree(out / "samples" / "steam", st)
        r = run(["cmd", "/c", str(out / "sdk" / "steam" / "build.bat"), sdk, str(st / "plugins" / "bltzsteam")], st, env)
        check("Steam-Plugin baut mit dem gcc des Pakets", r.returncode == 0 and "OK" in r.stdout,
              (r.stdout + r.stderr).replace("\r\n", " | ").strip()[-300:])
        run([str(blitzcc), "-trust-plugin", str(st / "plugins" / "bltzsteam")], st, env)
        r = run([str(blitzcc), "-q", "steam480.bb"], st, env)
        check("Steam-Beispiel wird zu einem Programm",
              r.returncode == 0 and (st / "steam480.exe").exists() and (st / "steam_api64.dll").exists(),
              (r.stdout + r.stderr).strip()[:300])
    else:
        log("SKIP  Steam-Plugin bauen (STEAMWORKS_SDK nicht gesetzt)")

    shutil.rmtree(work, ignore_errors=True)
    return failures


# ---------------------------------------------------------------------------

def zip_dir(folder, target):
    if target.exists():
        target.unlink()
    with zipfile.ZipFile(target, "w", zipfile.ZIP_DEFLATED, compresslevel=6) as z:
        for path in sorted(folder.rglob("*")):
            if path.is_file():
                z.write(path, Path(folder.name) / path.relative_to(folder))


def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for block in iter(lambda: f.read(1 << 20), b""):
            h.update(block)
    return h.hexdigest()


def dir_size(folder):
    return sum(p.stat().st_size for p in folder.rglob("*") if p.is_file())


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--no-zip", action="store_true")
    ap.add_argument("--no-build", action="store_true", help="ide/dist nicht neu bauen")
    ap.add_argument("--verify", action="store_true")
    ap.add_argument("--label", default="", help="Namenszusatz fuer ein Testpaket, z. B. test1")
    args = ap.parse_args()
    if args.label and not re.fullmatch(r"[A-Za-z0-9._-]+", args.label):
        ap.error("--label: nur Buchstaben, Ziffern, Punkt, Unterstrich und Bindestrich")

    ver = version()
    reported = subprocess.run([str(ROOT / "bin" / "blitzcc.exe"), "-v"], capture_output=True, text=True).stdout
    if ver not in reported:
        raise SystemExit(f"bin/blitzcc.exe meldet '{reported.strip()}', erwartet {ver} - neu bauen")

    if not args.label and released_elsewhere(ver):
        raise SystemExit(f"v{ver} ist schon veroeffentlicht und der Stand ist ein anderer - "
                         "Version in ide/package.json erhoehen oder --label <name> angeben")
    name_ver = f"{ver}-{args.label}" if args.label else ver

    out = ROOT / "dist" / f"bltznxt-v{name_ver}-win64"
    if out.exists():
        shutil.rmtree(out)
    out.mkdir(parents=True)

    # Die Version steckt im gebauten Renderer ("About"): immer frisch bauen
    if not args.no_build:
        log("... npm run build (ide)")
        r = subprocess.run("npm run build", cwd=ROOT / "ide", shell=True, capture_output=True, text=True)
        if r.returncode != 0:
            raise SystemExit(f"npm run build ist fehlgeschlagen:\n{r.stdout}\n{r.stderr}")

    for step in (add_compiler, add_libs, add_toolchain, add_runtime, add_ide, add_samples, add_plugins):
        log(f"... {step.__name__}")
        step(out)
    add_docs(out, name_ver)
    log(f"Ordner: {out}  ({dir_size(out) / 1e6:.0f} MB)")

    failures = verify(out) if args.verify else 0

    if not args.no_zip:
        target = ROOT / "dist" / f"bltznxt-v{name_ver}-win64.zip"
        log(f"... ZIP {target.name}")
        zip_dir(out, target)
        digest = sha256(target)
        (ROOT / "dist" / f"{target.name}.sha256").write_text(f"{digest} *{target.name}\n", encoding="ascii", newline=chr(10))
        log(f"ZIP: {target}  ({target.stat().st_size / 1e6:.0f} MB)\nSHA-256: {digest}")

    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
