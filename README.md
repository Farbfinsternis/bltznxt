<p align="center">
  <img src="steam-update.jpg" alt="BLTZNXT Steam Update" width="720">
</p>

# BlitzNext

**BlitzNext** is the successor to Blitz3D: a modern compiler that turns Blitz3D (`.bb`) source files into native Windows and Linux programs via a C++17 transpilation pipeline, using g++ (bundled on Windows) and SDL3 for audio and graphics. It aims to do everything the original could — and to run the programs written for it, unchanged.

> **Status: active development — v0.11.0, "The Steam Update": use Steamworks in your own games (achievements, stats, cloud saves, leaderboards, the overlay) and take your game from the BLTZNXT IDE to Steam, from a clean game folder to the upload. Steam support is experimental: no game has gone all the way through Steam with BLTZNXT yet, so please [tell us](https://github.com/Farbfinsternis/bltznxt/issues) how it went.** There are ready-made packages for Windows and Linux: [download them from the latest release](https://github.com/Farbfinsternis/bltznxt/releases/latest), unpack, and start `BLTZNXT IDE.bat` (Windows) or `bltznxt-ide` (Linux). BlitzNext compiles and runs the unmodified game **blox-n-balls**, and it can be used to make new games: [Friendly Fire](samples/friendlyfire/), a small Quake III style arena shooter, is an ordinary Blitz3D program that loads its models as glTF from Blender and plays its sounds in 3D. The runtime includes keyframe and skeletal animation, glTF, 3D sound, planes and terrain; full gameplay compatibility of old programs is still being verified.
> **[KNOWN_ISSUES.md](KNOWN_ISSUES.md) lists everything that does not yet behave like Blitz3D** — please check it before reporting a bug.
> See [roadmap.md](roadmap.md) and [ROADMAP3D.md](ROADMAP3D.md) for the milestones and [DEVLOG.md](DEVLOG.md) for the changelog.

---

## In Memory of Mark Sibly

Blitz3D was the work of one person. Mark Sibly built a language that let thousands of people make their first game, write their first loop, see something move on screen for the first time. It was direct, it was fast, and it got out of the way. No engine before it was quite so honest about what programming could feel like when the barrier was low enough.

Mark passed away in 2024. BlitzNext exists to carry his idea forward — the belief that making something should be simple, and that simple things can still be powerful.

---

## Who Is This For?

**Blitz3D veterans** — Your old `.bb` projects deserve to run on modern hardware. BlitzNext brings the language you know forward without changing its feel. No rewrites, no ports — just compile and go.

**Retro enthusiasts** — Blitz3D had a charm that modern engines don't replicate: instant results, no boilerplate, a game on screen in ten lines of code. That philosophy is alive here.

**Beginners** — Blitz3D was one of the friendliest ways to learn programming ever made. `Print "Hello"` works. No classes, no frameworks, no build configuration. BlitzNext keeps that low floor intact while targeting modern Windows natively.

---

## The Promise

BlitzNext is meant to replace Blitz3D, not to be a museum copy of it. For old programs that means:

- **They run.** A program that ran in Blitz3D compiles unchanged and does not crash or stop
  halfway through.
- **They stay playable.** Game logic, controls, menus, files and saved data work as their
  authors intended.
- **They may look a little different.** Lighting is computed with modern methods, and small
  differences in rendering, rounding or timing are accepted — a camera may follow the ball a
  hair differently, a bird may fly a slightly different curve. What is on screen and what the
  program does stay the same.

Where BlitzNext deliberately does things differently, it says so in
[KNOWN_ISSUES.md](KNOWN_ISSUES.md) under "Intentional differences"; small known differences
that do not break programs are listed there under "Accepted differences". Anything that breaks
an old program is a bug.

---

## Compatibility Progress

*State 2026-10-27:* no open bug that can break an old program, and every Blitz3D command is
available — the DirectPlay multiplayer commands on a protocol of their own
([NETWORKING.md](NETWORKING.md)). Differences are listed in [KNOWN_ISSUES.md](KNOWN_ISSUES.md).
Userlibs are not supported, so `CallDLL` does nothing; [plugins](#plugins) replace them.

Compatibility is measured, not estimated: language questions are answered from the
[original source](https://github.com/blitz-research/blitz3d), and behaviour is compared with a
running Blitz3D 1.108 — to find out what a command does, not to reproduce every last pixel. None
of the 156 example sources that ship with Blitz3D uses a missing command.

**Sample baseline.** The 156 sources that ship with Blitz3D hold 105 programs, 103 of which
Blitz3D itself compiles. Each is started side by side in Blitz3D and BlitzNext, with the
same keys and answers, and the pictures and output are compared. On 2026-10-27 (v0.7.0)
all 103 compile, start and run like the original; on 2026-10-25 it was 97, 94 and 85.

**Test priority.** blox-n-balls is the primary integration test: all 26 source files compile
unchanged, it loads, the menus work and levels can be played. It uses only part of Blitz3D,
so focused regression tests and comparisons with Blitz3D cover the rest. Blitz2D programs are a
secondary target.

---

## Getting Started

### The easy way: the release packages

**Windows.** Download the Windows ZIP (`bltznxt-v…-win64.zip`) from the [releases page](https://github.com/Farbfinsternis/bltznxt/releases), unpack it anywhere and double-click `BLTZNXT IDE.bat`. Compiler, IDE, C++ toolchain and SDL3 are all inside — nothing to install. (Windows may warn about an unsigned program the first time: *More info > Run anyway*.)

**Linux.** Download the Linux archive (`bltznxt-v…-linux-x64.tar.gz`), unpack it and start the IDE:

```bash
sudo apt install build-essential        # the C++ compiler BlitzNext uses (Fedora: gcc-c++, Arch: base-devel)
tar xzf bltznxt-v*-linux-x64.tar.gz
bltznxt-v*-linux-x64/bltznxt-ide
```

Compiler, IDE and SDL3 are inside; only `g++` comes from the system. The package is built on Ubuntu 24.04 and needs glibc 2.39 or newer (Ubuntu 24.04, Debian 13, Fedora 40, current Arch); on older systems build it from source as below. Recommended: `fonts-liberation`, so Arial, Times New Roman and Courier New measure as on Windows.

Then *File > Open Folder…* → `samples/friendlyfire`, open `friendlyfire.bb`, press **F5**. See [The BLTZNXT IDE](#the-bltznxt-ide).

### From source

#### Windows

Requirements: Windows 10/11, `git`, and `curl` and `tar` (built into modern Windows).

```bat
git clone https://github.com/Farbfinsternis/bltznxt
cd bltznxt
build_windows.bat
```

`build_windows.bat` downloads the MinGW toolchain and SDL3, then builds `bin\blitzcc.exe`. No manual dependency installation required.

For the IDE you also need [Node.js](https://nodejs.org/) 18 or newer:

```bat
cd ide
npm install
npm start
```

#### Linux

Requirements: a 64-bit Linux with a desktop, `git`, a C++ compiler, CMake 3.16 or newer and the development packages SDL3 is built against. `build_linux.sh --check` lists what is missing and prints the install command for apt, dnf, pacman or zypper. On Ubuntu 24.04:

```bash
sudo apt install build-essential cmake git pkg-config ninja-build \
  libx11-dev libxext-dev libxrandr-dev libxcursor-dev libxfixes-dev libxi-dev libxss-dev \
  libxtst-dev libxkbcommon-dev libwayland-dev wayland-protocols libdecor-0-dev \
  libgl1-mesa-dev libegl1-mesa-dev libgles2-mesa-dev libdrm-dev libgbm-dev \
  libasound2-dev libpulse-dev libpipewire-0.3-dev libdbus-1-dev libudev-dev libibus-1.0-dev \
  libfreetype-dev libharfbuzz-dev libfontconfig-dev
git clone https://github.com/Farbfinsternis/bltznxt
cd bltznxt
./build_linux.sh
```

`build_linux.sh` takes the compiler and CMake from the system, downloads SDL3 and SDL3_ttf (checksum-verified), builds them into `libs/linux/` and then builds `bin/blitzcc`. Later runs reuse what is there. Options: `--check` (only check the dependencies), `--setup-only` (stop before blitzcc), `--clean-deps` (rebuild SDL).

For the IDE you also need Node.js 18 or newer with npm (`sudo apt install nodejs npm`), then:

```bash
ide/start-linux.sh
```

It installs the npm packages on the first run and starts the IDE.

To start it with a click from then on, `scripts/install-desktop.sh` adds "BLTZNXT IDE" to the application menu and puts an icon on the desktop (`--no-desktop` skips the icon, `--uninstall` removes both). Under WSL on Windows 11 the script installs for all users (it asks for the sudo password), because only those entries reach the Windows Start menu, where "BLTZNXT IDE (Ubuntu-24.04)" then appears.

#### Your first program


Create `hello.bb`:
```blitz3d
Print "Hello from BlitzNext!"
WaitKey
```

Compile it:
```bat
bin\blitzcc.exe hello.bb
```

or on Linux:
```bash
bin/blitzcc hello.bb
```

`hello.exe` (on Linux: `hello`) appears next to the source file, together with the SDL3 library, and runs standalone.

---

## What Works Today

| Area | Available |
|------|-----------|
| **Language** | Every Blitz3D construct: control flow, functions, `Type` objects, arrays, `Const`, `Goto`/`Gosub`, `Data`/`Read`, `Include` |
| **Runtime** | Maths, strings, files, banks, timers, keyboard, mouse, joystick and gamepad, audio including 3D sound, TCP and UDP |
| **Multiplayer** | The 14 DirectPlay commands on BlitzNext's own UDP protocol over IPv4 and IPv6, LAN search, list server for internet games, NAT hole punching, host migration — see [NETWORKING.md](NETWORKING.md) |
| **2D** | Drawing, text and fonts, images with masks, handles and transforms, pixel buffers, image overlap tests |
| **Debugger** | Breakpoints, single steps, variables, watch expressions and call stack in the BLTZNXT IDE, on Windows and Linux; runtime errors stop at their line — see [DEBUGGING.md](DEBUGGING.md) |
| **Steam** (experimental) | 63 commands for achievements, stats, cloud saves, leaderboards, rich presence, the overlay and the Steam Deck; game folder and upload from the IDE — see [STEAM_GUIDE.md](STEAM_GUIDE.md) |
| **Plugins** | Commands and constants from 64-bit libraries (Windows, Linux) with a frozen interface, checked arguments and handles, IDE completion; template and guide included — see [Plugins](#plugins) |
| **3D** | Entities, cameras, lights, textures, brushes, meshes and surfaces, `.x`/`.3ds`/`.b3d`/MD2/glTF loading, animation, sprites, mirrors, collisions, picking and projection, terrain |

Where something exists but does not yet behave like Blitz3D, it is listed in
[KNOWN_ISSUES.md](KNOWN_ISSUES.md). `blitzcc -k` prints every available command, `blitzcc +k`
their signatures.

**`Graphics` modes.** Modes 0, 1, 2, 3, 6 and 7 behave as in Blitz3D: 0 is full screen, or a
window when the program is built with `-d`; 1 is full screen; 2 a window; 3 a window you can
resize, with the picture stretched to it; 6 and 7 are 2 and 3 that pause while the window is
inactive, as full screen does. One extra: mode `5` opens a resizable window at twice the size
that scales the `w×h` picture with letterboxing. Any other mode stops with
`Illegal Graphics mode`. With `BLTZNXT_WINDOWED=1` in the environment every program stays in a
window and never pauses — the test suite runs that way.

---

## CLI Reference

```
blitzcc [options] <file.bb>

  -h          Show help
  -v          Show version
  -q          Quiet mode (suppress progress output)
  +q          Very quiet mode
  -c          Transpile only — emit .cpp, skip compile step
  -d          Debug build: a runtime error names the file, the line and the calls that
              led there; somewhat slower. Graphics mode 0 opens a window, as in
              Blitz3D's debug build
  -cppdebug   For work on BLTZNXT itself: debug info for the generated C++ (-g), no
              optimisation, keeps the .cpp
  -release    Release build, optimised with -O2 (default; explicit flag for IDE compatibility)
  -o <name>   Output executable name (without .exe)
  -icon <file>       Program icon, .ico or .png: the window icon; on Windows also
                     the icon of the .exe (on Linux the window icon, from a .png or .ico)
  -version <1.2.3.4> Version information of the .exe (Windows only)
  -product <text>    Product name (Windows version information)
  -company <text>    Company or author (Windows version information)
  -copyright <text>  Copyright (Windows version information)
  -k          List all known built-in command names
  +k          List keywords and commands with signatures, in Blitz3D's format
  -plugin-check [--write] <dir>
                       Load a plugin, list its commands, constants and dependencies,
                       report what is wrong; --write writes its <name>.bltzplug
  -plugin-list [file]  All plugins found, as JSON (for the IDE)

Environment:
  BLITZPATH   Fallback root for toolchain lookup (after CWD and ../)
  blitzide    Set by the Blitz3D IDE (see below)
  BLTZNXT_WINDOWED  Set to 1 when running a program: all Graphics modes open a window
```

---

## The BLTZNXT IDE

BlitzNext comes with its own IDE (`ide/`, an Electron application with the Monaco editor). Its first
goal is the same as the compiler's: do what the original Blitz3D IDE does — same menus, same keys —
and then go a little further. It is built from a small core and extensions; the plan and its
reasons are in [ide/PLAN.md](ide/PLAN.md).

| | |
|---|---|
| **F5** / **F6** / **F7** | Run program / run again / check for errors |
| **Shift+F5** | Stop the program |
| **F9** | Set or remove a breakpoint; while the program is stopped there, **F5** continues |
| **F10** / **F11** / **Shift+F11** | Step over / into / out |
| **F12** or **Ctrl+click** | Go to the definition, also across `Include` files |
| **Program > Create Executable…** | Build a standalone `.exe` |
| **Ctrl+N** / **Ctrl+O** / **Ctrl+S** | New (untitled tabs run without saving) / open / save |
| **Ctrl+B** | Show/hide the file sidebar; *File > Open Folder…* chooses its folder |
| **Ctrl+F** / **F3** / **Ctrl+R** | Find / find next / replace |
| **Ctrl+Alt+B** / **Ctrl+Shift+O** | Show/hide the jump list / go to a function, type or label |
| **Ctrl+,** | Settings |

- **Editing** as in the original: the seven colours (theme "Blitz3D Classic" by default, Dark and Light
  included), keywords corrected to their spelling as you type, tab/shift-tab indent.
- **Completion that knows your program**: your own functions with their parameters, types and their
  fields after `\`, constants, globals, locals and labels — also from `Include` files that are not
  open. The parameters show while you type, for commands and your own functions.
- **Jump list** in a sidebar on the right (functions, types, labels, constants, globals, with a
  filter), and **code folding** for functions, types, blocks and runs of comment lines.
- **Themes and settings**: a settings page with every colour of the editor and the window, bold,
  italic and underline per colour, and a live preview; the colours of the Blitz3D IDE can be
  imported from `blitzide.prefs`. Themes and translations are shared as `.bltzpkg` packages —
  plain data, never code. English and German are built in.
- **Projects**, optional: *File > New Project…* makes a `.bltzprj` file next to the code. F5 then
  always builds the main file, and the program gets its own icon and, on Windows, version
  information (`blitzcc -icon`, `-version`, …). Without a project everything works as before.
- **File sidebar** with a context menu: new file or folder, rename (open tabs follow), delete into
  the Recycle Bin or trash, show in the file manager, copy the path.
- **Building**: the Output tab shows what the compiler does phase by phase with the elapsed time;
  an error opens the file at the place, marks it in the editor and adds a clickable line.
- **Debugger**: breakpoints in the editor, single steps, all variables with the objects of every type
  and the contents of arrays, values you can change, watch expressions and the call stack. A runtime
  error stops at its line. The guide is [DEBUGGING.md](DEBUGGING.md).
- **Game folder and Steam**: *Program › Create Game Folder…* puts the program, its libraries, the files
  you list and the license texts into a clean folder to pass on. With Steam (experimental), the IDE
  builds the Steam plugin and uploads the game folder with Valve's `steamcmd`, see [Steam](#steam-experimental).
- **Files**: byte-exact for old programs — Windows-1252 and CRLF files come out as they went in, and
  a file you did not change is never rewritten; `file.bb_bak1`, `_bak2` backups like the original.
- **Help**: F1 opens the article for the command under the cursor, and hovering shows a short
  summary. The help covers every command and keyword, the language, the IDE, networking, plugins
  and Steam, with lessons and examples you can run from the help; it works offline.

From a checkout: `cd ide`, `npm install`, `npm run build`, `npm start` (it finds `../bin/blitzcc.exe`).
Tests: `npm run test:all` (unit tests, the compiler protocol against the real `blitzcc`, and the UI in
a real window). The release package is built by `py scripts/package_release.py --verify`.

---

## Plugins

Plugins add commands and constants to the language. They take the place of Blitz3D's userlibs,
but as 64-bit libraries for Windows and Linux with an interface that checks every call: the
number and types of the arguments, handles and banks. A wrong call becomes a runtime error,
not a crash. A program calls plugin commands like built-in ones, and the IDE colours and
completes them, with their help text.

- **Using one:** put it into `plugins/<name>/` next to your source file, or into `plugins/` of
  BLTZNXT for every program. `blitzcc -o` copies the plugins a program uses next to it. A program
  that uses no plugin command does not depend on any plugin.
- **Writing one:** start with [sdk/plugin_template](sdk/plugin_template) (C, with build scripts
  for the bundled MinGW and for Linux) and read [PLUGIN_AUTHORS.md](PLUGIN_AUTHORS.md). Any
  language that can export a C function works; closed-source plugins are allowed. The header
  [bltznxt_plugin.h](src/compiler/bltznxt_plugin.h) and the template are under the zlib license.
- **Stable:** plugin ABI 1 is frozen. A plugin built against it keeps working with every later
  BLTZNXT version, without being rebuilt.
- **No plugin code while you work:** the compiler and the IDE never load a plugin. They read its
  description file `<name>.bltzplug`, which holds the SHA-256 of the library it describes. Plugin
  code runs only when a program that uses the plugin starts. A plugin is a program like any
  other, so install plugins only from people you trust.
- **Plugins from a project need your OK:** a plugin that came with a project (in `plugins/` next
  to the source, say from a downloaded ZIP) is used only after you allow it on your computer.
  The IDE asks the first time you run the program and shows where the plugin lies; on the
  command line it is `blitzcc -trust-plugin <folder>`. The approval covers the files as they are:
  a rebuilt or replaced library or `ship_files` file asks again. Plugins in BLTZNXT's own
  `plugins/` folder need no approval (you put them there), and one you build yourself is
  allowed by `-plugin-check --write`. If a project brings a plugin you have installed too, its own
  copy is used and blitzcc warns.

The design and its rules are in [PLUGINS.md](PLUGINS.md) (German).

---

## Steam (experimental)

Steamworks in your own games, and help to get them onto Steam. The guide is
[STEAM_GUIDE.md](STEAM_GUIDE.md).

- **The plugin:** `bltzsteam` comes as source code. In the IDE, *Program › Set Up Steam
  (experimental)...* builds it with your copy of Valve's Steamworks SDK (1.65 or newer); Valve does
  not allow passing the SDK on. Without the IDE: `sdk/steam/build.bat` or `build.sh`.
- **The commands:** achievements, stats, cloud saves (as files and as banks), leaderboards, rich
  presence, the overlay, DLC and beta branches, Steam Deck and other Steam devices. Without Steam,
  every command returns 0 or "" and the game keeps running. Examples for Valve's test app 480 are
  in [samples/steam](samples/steam/).
- **The project:** App ID, a depot for Windows and one for Linux, description and beta branch. F5
  passes the App ID to the program and keeps Steam from starting the installed game instead.
- **The game folder:** *Program › Create Game Folder...* makes a clean folder to pass on, with or
  without Steam: program, libraries, the files you list and the license texts.
- **The upload:** *Program › Upload to Steam (experimental)...* checks the folder and the project
  line by line, writes the scripts for Valve's `steamcmd` and starts it in a window of its own,
  a trial run first. `steamcmd` asks for your password and the Steam Guard code; BLTZNXT never sees
  them. Releasing the game stays a button on Valve's website.

**Experimental:** the commands were tried against Valve's test app 480 on Windows. A real upload, a
game started by Steam and the Steam Deck could not be tested, because that needs an App ID of our
own. If you publish with BLTZNXT, please report what works and what does not on
[GitHub](https://github.com/Farbfinsternis/bltznxt/issues). BLTZNXT is not affiliated with Valve.

---

## Using the Blitz3D IDE

The original Blitz3D IDE can use BLTZNXT instead of its own compiler. `blitzcc` answers the
IDE the way Blitz3D's compiler does: it checks its environment when the IDE starts, delivers the
keywords for syntax highlighting and quick help, runs the program after compiling (F5), reports
an error so that the IDE jumps to its line — also inside an `Include`d file —, and supports
*Check* and *Create Executable*. The program runs in the folder of its source file and gets the
IDE's command line.

Setup, in PowerShell (adjust both paths; an installation under *Program Files* needs an
administrator prompt):

```powershell
$b3d = "C:\Blitz3D"        # the Blitz3D installation
$bn  = "F:\bltznxt"        # a built BLTZNXT checkout
Rename-Item "$b3d\bin\blitzcc.exe" blitzcc_blitz3d.exe
Copy-Item "$bn\bin\blitzcc.exe", "$bn\bin\libstdc++-6.dll", "$bn\bin\libgcc_s_seh-1.dll",
          "$bn\bin\libwinpthread-1.dll" "$b3d\bin\"
foreach ($d in "tools", "src", "libs") { New-Item -ItemType Junction -Path "$b3d\$d" -Target "$bn\$d" }
```

The junctions make BLTZNXT's toolchain, runtime and SDL visible from the Blitz3D folder without
copying them. To go back, delete the four copied files, remove the junctions with
`cmd /c rmdir "$b3d\tools"` (and `src`, `libs` — this removes only the link) and rename
`blitzcc_blitz3d.exe` back.

Not available: a debugger; that is part of the [BLTZNXT IDE](#the-bltznxt-ide). Programs always
run with BLTZNXT's runtime checks. With the Blitz3D IDE's debug switch on, a runtime error also names the file and the line, and `Graphics` mode 0
opens a window, as it does in Blitz3D. The quick help shows BLTZNXT's parameter names (`h` instead of
`entity`).

---

## Repository Layout

This repository holds two deliberately independent subprojects:

```
bltznxt/
  src/compiler/   ← the compiler and the sources of the runtime
  bin/ tests/ examples/ libs/ tools/
  listserver/     ← list server for internet games (games.php, listserver.js)
  sdk/            ← plugin template (bltznxt_plugin.h is in src/compiler/)
  CMakeLists.txt  build_windows.bat  build_linux.sh
  ide/            ← BLTZNXT IDE (Electron + Vite + Monaco)
```

**They have no dependency on each other, and that is a rule, not an accident.**

The only contract between them is the `blitzcc` command line — a process boundary:
arguments in, stdout/stderr and an exit code out. Concretely:

- The IDE never includes, links against, or reads anything under `src/compiler/`.
- The IDE never hard-codes a path to `bin/blitzcc.exe`. The compiler location is
  configuration, resolved in this order: IDE setting → the `blitzcc` shipped next to the
  IDE (`../bin`, in the release package) → `BLITZPATH` → `PATH` → optionally
  `../bin/blitzcc.exe` as a developer convenience. The IDE runs against
  any installed BlitzNext, and starts fine with no compiler present at all.
- The IDE never freezes the built-in command list into its own source. It calls
  `blitzcc +k` (and `-plugin-list` for plugins) at runtime, so autocomplete stays correct against a compiler that is
  newer than the IDE. Copying `kCommands[]` into the IDE would create a silent,
  versioned coupling — don't.
- Each side builds on its own: CMake / `build_windows.bat` for the compiler, npm for
  the IDE. Neither build script references the other. They version independently.

The compiler is IDE-agnostic by design and predates the IDE: the GCC-style error
format (`file:line:col: error: message`), the exit-code contract, and the `-k` / `+k`
flags exist precisely so that *any* editor can drive it.

---

## Architecture

BlitzNext is a transpiler: preprocess, lex, parse, check, emit C++17, hand the
result to g++. The entire compiler fits in `src/compiler/`:

```
src/compiler/
  blitzcc.cpp       ← entry point, CLI, build orchestration
  lexer.h           ← case-insensitive tokenizer
  preprocessor.h    ← #Include handling
  sourcemap.h       ← stream line → (file, line), so diagnostics survive Include
  token.h           ← token types
  ast.h             ← AST node definitions
  parser.h          ← recursive-descent parser
  semant.h          ← semantic pass: symbol tables, types, arity
  constfold.h       ← folds Const values at compile time, as Blitz3D does
  constval.h        ← a folded int/float/string value and its conversions
  commands.h        ← built-in command table (generated, see scripts/)
  emitter.h         ← C++17 code generator (Visitor)
  bb_api.h          ← what a translated program sees: the small hot parts in full, every other command declared
  bb_runtime.cpp    ← the whole runtime as one unit, compiled once into libs/runtime/libbltzrt.a
  bb_thirdparty.cpp ← stb_image, dr_mp3 and stb_vorbis, compiled once into the same library
  bb_runtime.h      ← core runtime (types, data, I/O)
  bb_math.h         ← math functions
  bb_string.h       ← string functions
  bb_numconv.h      ← float → string and float → int as Blitz3D (runtime and compiler)
  bb_system.h       ← time, system, process
  bb_file.h         ← file I/O
  bb_socket.h       ← TCP streams and hostname lookup
  bb_bank.h         ← memory banks
  bb_sdl.h          ← SDL3 window & event loop
  bb_input.h        ← keyboard, mouse, joystick
  bb_sound.h        ← audio playback
  bb_sound3d.h      ← 3D positional audio
  bb_graphics2d.h   ← 2D graphics (window, buffer, color, shapes, text, fonts)
  bb_image.h        ← image loading, drawing, manipulation, pixel buffer (M44–M46b)
  bb_gl_ctx.h       ← OpenGL 3.3 Core loader (60 fn pointers via SDL_GL_GetProcAddress)
  bb_entity_core.h  ← entity handle system, scene graph, transforms, hierarchy (3D-03–05)
  bb_camera.h       ← camera entity, view/projection matrices, fog (3D-06)
  bb_shader.h       ← three built-in GLSL 3.3 shaders (unlit, textured, lit), shared texture and fog blocks (3D-07)
  bb_mesh_core.h    ← VAO/VBO/EBO upload + draw, interleaved vertex format (3D-08)
  bb_mesh.h         ← mesh entity, primitive generators, RenderWorld pass (3D-09)
  bb_graphics3d.h   ← Graphics3D, UpdateWorld, RenderWorld, scene globals (3D-01–09)
  bb_gfxmode.h      ← graphics driver and mode enumeration (3D-00)
  bb_texture.h      ← textures (3D-11)
  bb_light.h        ← lights (3D-12)
  bb_loader.h       ← LoadMesh / LoadAnimMesh, .3ds loader, hierarchies (3D-13, 3D-19)
  bb_loader_x.h     ← DirectX .x loader, text and binary, also packed (3D-13)
  bb_loader_b3d.h   ← Blitz3D .b3d loader with bones (3D-19)
  bb_loader_gltf.h  ← glTF 2.0 loader for the Blitz3D renderer (3D-24)
  bb_animation.h    ← animation keys, sequences, Animate & co. (3D-19)
  bb_brush.h        ← brushes (3D-15)
  bb_surface.h      ← surfaces, vertices, triangles (3D-15)
  bb_sprite.h       ← sprites and view modes (3D-16)
  bb_mirror.h       ← reflected scene passes (3D-16)
  bb_plane.h        ← infinite planes, built per camera (CreatePlane)
  bb_collision.h    ← collisions, line/entity picking and visibility (3D-17–18)
  suggest.h         ← "did you mean …?" for unknown names
```

The runtime comes **compiled ahead**, the way Blitz3D shipped its own: the release packages bring `libs/runtime/libbltzrt.a` ready, and in a checkout blitzcc compiles it once on the first build (again only when a runtime source changes). The generated `.cpp` file includes just `bb_api.h`, so g++ (the bundled MinGW on Windows, the system's g++ on Linux) compiles only your program and links it against the library. `blitzcc -monolithic` still compiles everything in one unit, as before.

---

## Roadmap Overview

### Coming updates

Every larger update has one theme. First BlitzNext catches up with the last things Blitz3D could do, then it grows past it. No dates; order and names may still change.

| Update | What it brings |
|--------|----------------|
| **Vector Update** | Vectors become part of the language. Three lines for x, y and z turn into one: `pos = pos + vel * 2`. With commands for length, distance, dot and cross product. |
| **Render Target Update** | A camera renders straight into a texture: mirrors, in-game monitors and minimaps without a detour. Bright lights no longer burn out; exposure and tone mapping are set per camera. |
| **Material Update** | Modern materials: metal, rough and smooth surfaces, normal maps and reflections of the surroundings. Models from Blender bring their materials along through glTF. Old programs keep running unchanged. |
| **Shadow Update** | Real shadows for every kind of light, switched on from the start. If an old game already brings its own shadows, one line turns them off. |
| **Effects Update** | Bloom, ambient occlusion and colour correction as simple commands. If you want more, chain your own image effects in the main loop. |
| **Shader Update** | Shaders in Blitz syntax instead of GLSL: one language for the game and the graphics card, with error messages in Blitz terms. For image effects and for your own materials. |
| **UI Update** | Windows, menus, buttons, lists and text fields as in BlitzPlus, plus a 3D view in the middle of a window. Write editors and tools in Blitz. |

### Milestones so far

Milestones 6–46 (language, runtime, 2D) are implemented, with compatibility defects tracked separately. The 3D work is tracked in [ROADMAP3D.md](ROADMAP3D.md); several milestones contain both implemented and missing commands. See [roadmap.md](roadmap.md) for the 2D detail.

Where the 3D engine is heading — one modern material model, per-pixel lighting, shadows, render passes, `Vec2`/`Vec3`/`Vec4` vectors in the language and shaders written in Blitz syntax — is laid out in the design document [ENGINE_DESIGN.md](ENGINE_DESIGN.md) (German, draft, nothing of it implemented yet).

| Phase | Scope | Status |
|-------|-------|--------|
| A — IDE & CLI | Error format, CLI flags | ✓ Done |
| B — Language Core | Types, Arrays, Const, Data, Goto | ✓ Done |
| C — Math | Trig, random | ✓ Done |
| D — Strings | Extraction, transformation, encoding | ✓ Done |
| E — Time & System | MilliSecs, Timer, AppTitle, ExecFile | ✓ Done |
| F — File I/O | Open/Read/Write/Dir | ✓ Done |
| G — Banks | Alloc, Peek, Poke | ✓ Done |
| H — SDL3 | Window init, event loop | ✓ Done |
| I — Input | Keyboard, Mouse, Joystick | ✓ Done |
| J — Audio | Sound, Music, 3D audio | ✓ Done |
| K — 2D Graphics | Window, buffer, color, shapes, text, fonts, images, pixel buffer | ✓ Done |
| L — 3D Foundation | GL context, UpdateWorld/RenderWorld, entity system, camera (3D-01–06) | ✓ Done |
| 3D-07 – 3D-12 | Shaders, geometry buffers, primitives, appearance, textures, lighting | ✓ Done |
| 3D-13, 3D-15 | `.x`/`.3ds` mesh loading, brushes and surfaces available; remaining loader work in the roadmap | Partial / implemented subsets |
| 3D-16 | Sprites, mirrors and planes | Implemented, reference-tested |
| 3D-17 | Line, entity and camera picking, projection and camera fog | Implemented, reference-tested |
| 3D-18 | Collision methods, responses and result queries | Implemented, reference-tested |
| 3D-19 | Keyframe and skeletal animation, `.x`/`.3ds` hierarchies, `.b3d`; tweening missing | Implemented, reference-tested |
| 3D-24 | glTF (`.gltf`/`.glb`): nodes, meshes, materials as brushes, lightmaps on UV set 1, skinning, animations, morph targets | Implemented |
| 3D-22 | Terrain: ROAM level of detail, heightmaps, collisions and picking | Implemented, reference-tested |
| 3D-14, 3D-20, 3D-21, 3D-23 | OBJ loader, remaining 3D maths, BSP | Remaining roadmap work |

---

## Building from Source

**Windows:**

```bat
build_windows.bat
```

This script downloads MinGW and SDL3 on first run, then builds the compiler via CMake. Subsequent runs skip the download if the toolchain is already present.

**Linux:**

```bash
./build_linux.sh
```

Compiler and CMake come from the system; SDL3 and SDL3_ttf are built from source into `libs/linux/` on the first run. See [From source](#from-source) for the packages, and [LINUX_PORT.md](LINUX_PORT.md) for how the port works and what was tested.

**Release packages:** `scripts/package_release.py` builds the Windows ZIP, `scripts/package_linux.sh --verify` the Linux archive.

---

## Running Tests

```bash
bash tests/run_tests.sh
```

The same command runs the suite on Windows (Git Bash) and on Linux. On Linux the programs write
LF instead of CRLF and the `.expected` files are compared without carriage returns; with
`SDL_VIDEO_DRIVER=offscreen` no window opens on the screen.

The suite contains **308 tests, 106 of them negative**. Positive tests with an
`.expected` file are executed and their stdout is compared; the others are compile-only.
Negative tests require a nonzero compiler exit status and, where an `.expected_err` exists,
an exact diagnostic match. The current runner does not enforce exit code 1 specifically,
check the executed program's exit status, or impose timeouts.

The network commands get a runner of their own, `bash tests/net/run_net_tests.sh`, which
`run_tests.sh` calls at the end: each case in `tests/net/` starts several programs that talk to
each other over 127.0.0.1, and again over ::1, and compares the output of every one of them.
The cases with the list server or a simulated router need Node.js and are skipped without it.

Where expected values are identified as reference measurements, they come from Blitz3D 1.108.
The primary game test supplements this suite; it does not replace coverage of features absent
from blox-n-balls.

---

## Developer Log

See [DEVLOG.md](DEVLOG.md) for a full session-by-session changelog.

---

## The Blitz3D Source as a Reference

Blitz3D was released as open source under the zlib/libpng license and is archived at
[blitz-research/blitz3d](https://github.com/blitz-research/blitz3d). BlitzNext consults it as a
**behavioural reference**: when a question comes up about what the language actually does, the answer
is read out of the original compiler rather than guessed at.

That distinction matters, because guessing turned out to be expensive. A review that reconstructed
the language from intuition alone got several rules wrong in ways that produced silently incorrect
programs — and got two *bug reports* wrong as well, describing correct behaviour as broken. Reading
the original settled each of them in minutes:

| Question | Answer in `blitz-research/blitz3d` |
|----------|-----------------------------------|
| Operator precedence | `compiler/parser.cpp`: primary → unary → `^` → `*` `/` `Mod` → `Shl` `Shr` `Sar` → `+` `-` → comparisons → `And` `Or` `Xor` → `Not` |
| Is `^` right-associative? | No — left-associative, so `2^3^2` is 64 |
| Do `And` and `Or` have separate levels? | No — one level, evaluated left to right |
| Are `a$` and `a%` two variables? | No — the name alone identifies the variable; a contradicting tag is a `Variable type mismatch` error (`compiler/varnode.cpp`) |
| Is `"text" + n` an error? | No — a `+` with a string on either side makes the whole expression a string and converts the other side (`compiler/exprnode.cpp`) |
| Is an undeclared variable an error? | No — it is created on first use (the `//ugly auto decl!` branch in `varnode.cpp`) |
| What are the argument-count errors called? | `Too many parameters` / `Not enough parameters` (`ExprSeqNode::castTo`) |

**No source code is copied.** The rules above were read and re-implemented; `src/compiler/semant.h`
names the original file for each rule it enforces, so any of them can be checked against the source.
The command table in `src/compiler/commands.h` is generated from BlitzNext's *own* runtime headers by
`scripts/gen_commands.py`, not from Blitz3D's — it has to describe what this runtime accepts, which is
not always the same set.

### Checking against a running Blitz3D

Reading the source answers what the language *means*. A Blitz3D installation answers what it
*does* — and the two are not always the same thing when the reading is mine. If Blitz3D is
installed locally, `scripts/compare_reference.sh` runs every program in `tests/` and
`examples/` through both compilers with `-c` and reports only the verdict and the message:

```
bash scripts/compare_reference.sh [path/to/Blitz3D]     # or set $BLITZ3D_HOME
```

Nothing is executed, so it takes seconds. It is a finding list, not a failure list: a `neg_*.bb`
that pins a deliberate extra diagnostic belongs in the "we reject, it accepts" column, and
commands from this project's SDL layer show up as `Function 'x' not found` and are counted
separately as a library difference rather than a language one.

Its first run found six divergences that source-reading had missed, and two wrong assumptions in
tests written that same day — both derived from the original compiler's source, both plausible,
both wrong. What it cannot do is compare program *output*: a Blitz3D program draws into its own
window rather than writing to stdout.

### Where the reference ends: rendering

BlitzNext does not rebuild Blitz3D's picture; it implements what the 3D commands **mean**. The
original is the reference for everything a program **relies on** — geometry, transforms,
hierarchy, picks, collisions, which entities and cameras are drawn, what a texture contains, and
what a command returns. These are measured against a running Blitz3D, and they must be close
enough that a program works as intended; exactness down to the last digit or pixel is not the
goal. Where BlitzNext already matches exactly, it stays that way.

The *shading* is not bound to Direct3D 7. Gouraud shading, per-vertex specular and unbounded
`range/distance` attenuation were the limits of a 1999 fixed pipeline, not choices the authors of
Blitz3D programs made. BlitzNext keeps the role of every parameter — `EntityColor` is the diffuse
colour, `LightRange` is how far a light reaches, `EntityFX 1` ignores lighting, negative light
colours darken — but will compute lighting in a modern way, per pixel. There will be no compatible
lighting mode; today's renderer still approximates the old per-vertex lighting and is being replaced.
An old scene may therefore look darker or brighter than it did in 2002; that is intended and can be
corrected in the program with light colours, ranges or `AmbientLight`. Colours read back from the
rendered image with `ReadPixel` are not guaranteed to match Blitz3D.

The full guideline, including the table of parameter roles, is in [ROADMAP3D.md](ROADMAP3D.md) under
"Richtlinie: Was exakt stimmen muss und was besser werden darf".

The zlib license permits far more than this. The acknowledgement is here because the work deserves it:
a language design that is still worth reading twenty-five years later, and a compiler whose structure
makes whole classes of mistake impossible — which is a lesson this project keeps relearning.

---
## License

BLTZNXT is under the [zlib license](LICENSE): the compiler, the runtime, the IDE, the plugin
interface and the documentation. **Programs you build with BLTZNXT are yours.** You may sell them,
keep their source closed and publish them anywhere, without naming BLTZNXT.

Not covered by it:

- the third-party libraries [listed below](#third-party-libraries), which have their own licenses.
  A program you pass on brings SDL3 and SDL3_ttf along;
- the music, sounds, graphics, models and fonts of the example games in `samples/` and `examples/`.
  They are there to run the examples; please do not reuse them in other projects unless the notes
  next to them allow it;
- the BLTZNXT logos and theme pictures.

---

## Third-Party Libraries

BlitzNext bundles the following open-source libraries. Their source files are included in `src/thirdparty/` and `libs/`.

| Library | Author | License | Purpose |
|---------|--------|---------|---------|
| [SDL3](https://libsdl.org) | Sam Lantinga & contributors | zlib | Window, renderer, audio device, events |
| [SDL3_ttf](https://github.com/libsdl-org/SDL_ttf) | Sam Lantinga & contributors | zlib | TrueType font rendering |
| [stb_image](https://github.com/nothings/stb) | Sean Barrett | Public Domain / MIT | PNG, JPEG, BMP, TGA image loading |
| [stb_image_write](https://github.com/nothings/stb) | Sean Barrett | Public Domain | Image saving (PNG, BMP, TGA) |
| [stb_vorbis](https://github.com/nothings/stb) | Sean Barrett | Public Domain / MIT | OGG Vorbis audio decoding |
| [dr_mp3](https://github.com/mackron/dr_libs) | David Reid | Public Domain / MIT-0 | MP3 audio decoding |
| [JSON for Modern C++](https://github.com/nlohmann/json) | Niels Lohmann | MIT | JSON in the compiler (plugin descriptions); not part of your programs |
| [MinGW-w64](https://www.mingw-w64.org) | Various | GCC Runtime Exception + LGPL | C++ toolchain (bundled, downloaded at build time; a reduced copy is in the release package) |
| [Electron](https://www.electronjs.org) | OpenJS Foundation & contributors | MIT (Chromium: see `LICENSES.chromium.html`) | The IDE's application shell (release package) |
| [Monaco Editor](https://github.com/microsoft/monaco-editor) | Microsoft | MIT | The IDE's code editor |

The SDL3 and SDL3_ttf zlib licenses require that the license text is preserved in source and binary distributions and that the libraries are not misrepresented as original work. The stb libraries and dr_mp3 are public domain — no attribution is legally required, though it is given here as a matter of courtesy.

License texts for SDL3 and SDL3_ttf are included in `libs/sd3/LICENSE.txt` and `libs/sdl3_ttf/LICENSE.txt`, the one for JSON for Modern C++ in `src/thirdparty/nlohmann/LICENSE.MIT`. License statements for the stb libraries and dr_mp3 are embedded at the end of each respective header file.

---

## A Note on Authorship

BlitzNext was conceived and directed by Farbfinsternis, who had the excellent idea that someone should modernise a beloved programming language and the equally excellent follow-up idea that *someone* did not necessarily have to mean *him, entirely, alone*.

The lexer, the parser, the abstract syntax tree, the C++17 code generator, the SDL3 audio pipeline, 283 runtime functions, and several hundred deeply specific opinions about reserved identifiers were largely produced by Claude, a large language model made by Anthropic, who is available around the clock, harbours no grudges about being asked to rewrite the same function four times, and finds the phrase "undefined behaviour" quietly alarming.

This collaboration produces, if you stop and think about it, a rather peculiar situation: a compiler for a programming language created by one person has been substantially written by a different kind of entity entirely, at the direction of a third person, for the benefit of anyone who happens to have a `.bb` file from 2003 gathering dust on a hard drive. The universe, Mark Sibly once observed (almost certainly), is under no obligation to make sense.

It works, though. That part is not peculiar at all.

*Co-authored with [Claude](https://claude.ai) — because the alternative was typing it all by hand.*
