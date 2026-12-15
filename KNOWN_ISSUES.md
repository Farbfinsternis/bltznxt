# Known Issues

BlitzNext is meant to replace Blitz3D: an old program must compile unchanged, must not crash
or stop halfway, and must stay playable. Small differences in looks, rounding or timing are
accepted. This page lists where that promise is **not yet** kept — programs that are rejected
although Blitz3D accepts them, programs that run but work differently, and commands that
exist but do nothing — and, separately, the differences that are known and accepted.

Every entry below has been reproduced against a running **Blitz3D 1.108** and checked
against the official source code at
[blitz-research/blitz3d](https://github.com/blitz-research/blitz3d). The `BUG-nn` numbers
refer to the project's internal tracker, so fixes can be found in [DEVLOG.md](DEVLOG.md)
and the commit history.

*Last updated: 2026-10-29 — no open bugs, no missing commands.* A review against the
original on 2026-10-13 found eleven more (BUG-201 to BUG-211); all of them are fixed for
version 0.7.0.

If an old program breaks and the cause is not listed here, please open an issue with a
minimal `.bb` file and a description of what happens in both.

**Contents**

- [Intentional differences](#intentional-differences)
- [Accepted differences](#accepted-differences)
- [Missing commands](#missing-commands)
- [Umlauts and other non-ASCII characters](#umlauts-and-other-non-ascii-characters) — read this first
- [Language and compiler](#language-and-compiler)
- [3D graphics](#3d-graphics)
- [Platform and tooling](#platform-and-tooling)

---

## Intentional differences

These are not bugs but decisions, and they will stay:

- **3D lighting is not a copy of Direct3D 7.** BlitzNext keeps what every lighting and
  material command means — `EntityColor` is the diffuse colour, `LightRange` how far a light
  reaches, `EntityFX 1` ignores lighting, negative light colours darken — but the lighting
  itself is being rebuilt to be computed per pixel with modern formulas. Old scenes can look
  darker, brighter or smoother than they did. If a scene is too dark or too bright, adjust
  `AmbientLight`, the light colours or `LightRange` in the program.
  Where BlitzNext lights a model correctly and Blitz3D did not, BlitzNext stays correct. One
  example: an object scaled unevenly with `ScaleEntity` (say `1.5,0.5,1`) is shaded
  differently, because Direct3D 7 stretched its normals along with the object. (BUG-177)
- **Camera fog fades blended objects out instead of tinting them.** With `CameraFogMode 1`,
  an object drawn with `EntityBlend 3` (add) fades towards black and one with `EntityBlend 2`
  (multiply) towards white, so both vanish in the fog. Blitz3D mixes them towards the fog
  colour, which makes a distant fire sprite glow in the fog colour. Fog is also computed per
  pixel, and a camera with `CameraProjMode 2` (orthographic) gets fog by real distance, where
  Blitz3D showed practically none. (BUG-191)
- **`MoveMouse` leaves the real pointer alone while the window has no input focus.** In
  windowed mode Blitz3D keeps running in the background and moves the pointer anyway, so a
  game that recentres the mouse every frame traps the pointer of the whole desktop as soon as
  you switch to another window. `MouseX`, `MouseY` and the starting point for `MouseXSpeed`
  are still set, so the program sees no difference.
- **A hidden pointer that the program recentres stays inside the window.** After `HidePointer`,
  the first `MoveMouse` while the window has focus confines the pointer to the window — the usual
  mouse-look pattern. Blitz3D does not confine it in windowed mode, so a fast movement could
  carry the pointer out and a click would hit the window behind. `ShowPointer` or switching to
  another window (Alt+Tab) releases it. A program that hides the pointer to draw its own and never
  calls `MoveMouse` is not affected.
- **A program with graphics has no console window.** `blitzcc` links a program that calls
  `Graphics` or `Graphics3D` as a Windows GUI application, like Blitz3D. Started from a
  terminal, it still writes `Print` and error messages there; redirected output stays
  redirected. Started without a terminal (double-click, Blitz3D IDE), `Print`, `Write` and
  `Input` before `Graphics` open a console of their own, which `Graphics` closes again — where
  Blitz3D shows its text window. A text-only program keeps its console. Keys pressed in
  that console reach `KeyHit`, `KeyDown`, `GetKey` and `WaitKey`. (BUG-188, BUG-214)
- **Colours read back from the rendered 3D image are not guaranteed.** `ReadPixel` or
  `CopyRect` after `RenderWorld` return BlitzNext's shading, not Direct3D 7's. What is in the
  image — geometry, visibility, texture contents — does match.

- **In a window, `Flip` waits for the display.** `Flip` and `Flip 1` wait for the next
  screen refresh in a window as in fullscreen; only `Flip 0` does not wait. That is what the
  argument means in Blitz3D, where waiting is the default. Blitz3D itself no longer keeps to
  it in a window on today's Windows: its DirectDraw blit is not synchronised there, so a loop
  with `Flip` runs at about 150 frames per second on a 60 Hz monitor (measured: 164 in 2D,
  149 in 3D). BlitzNext runs it at the refresh rate instead, the speed such programs were
  written for — without waiting, a program that moves a fixed step per frame would run at
  thousands of frames per second. Programs that use `Flip 0` and time themselves with
  `MilliSecs()` or `CreateTimer` behave the same in both. (BUG-178)

- **Full screen keeps the desktop resolution.** `Graphics` and `Graphics3D` in modes 0 and 1
  cover the screen without switching the display to the program's resolution, as Blitz3D
  does; the picture is scaled up, with bars where the aspect ratio differs. (BUG-159, BUG-208)

- **Userlibs (`.decls`) are not supported, and will not be.** Blitz3D extends its command set with
  32-bit Windows DLLs declared in `userlibs/*.decls`; the interface prescribes `_stdcall` and hands
  the DLL raw addresses of banks and objects with no size and no type. BlitzNext leaves that out.
  Most of what people used it for was teaching Blitz3D what it could not do — up to whole rendering
  engines — and that is work BlitzNext does itself. The replacement is the plugin system: 64-bit
  plugins for Windows and Linux with a checked, stable interface ([PLUGIN_AUTHORS.md](PLUGIN_AUTHORS.md)).
  It is not compatible with `.decls`, so programs that rely on a userlib need a plugin and changes.
  A program that calls such a function is told which `.decls` file declares it, rather than that
  the command is unknown. The reasoning is in [VISION.md](VISION.md).

- **Entity commands always check their handles, as Blitz3D's debug mode does.** A freed or
  never-created entity, or one of the wrong kind, ends the program with Blitz3D's debug
  message — `Entity does not exist`, `Entity is not a camera`, `Parent entity does not exist`,
  `Collision index out of range` — on stderr. Blitz3D checks only in debug mode; a release
  build there crashes on handle 0 ("Memory access violation"), reads a freed entity's old
  values and lets `CameraZoom` on a cube write into foreign memory. A program that only ran
  by that accident stops here with the message. (BUG-170)
- **Fields of `Null` or a deleted object are always checked, as in Blitz3D's debug mode.**
  `p\x` on such a reference ends the program with `Object does not exist` on stderr, and so
  do `After Null` and `Before Null`. A Blitz3D release build crashes there. (BUG-104)
- **Multiplayer runs on BlitzNext's own UDP protocol, not on DirectPlay.** The 14 network
  commands keep their names and return values, but `StartNetGame` shows no dialog: it searches
  the LAN, joins a game it finds or hosts one. A BlitzNext program cannot join a game of a
  program built with the original Blitz3D. Message types travel as full integers instead of
  bytes, a message to one of the program's own players arrives, and a crashed host is
  replaced after 5 s. The name of a player who left stays available until the program has read
  the player's 101. Games run over IPv4 and IPv6, and a host behind NAT is reached by hole
  punching through public STUN servers when a list server is set; `JoinNetGame` also takes IPv6 addresses,
  with a port in brackets (`"[2a03:ed00::1]:2350"`). All differences and the new commands for
  finding games are in [NETWORKING.md](NETWORKING.md).
- **`MilliSecs()` counts from the start of the program, not from the start of the computer.**
  Blitz3D returns the computer's uptime as a 32-bit number, which turns negative after 24.8
  days and flips every deadline check like `If MilliSecs() < until` for weeks. BlitzNext
  starts at a value taken from the uptime (0 to 3.1 days, so `SeedRnd MilliSecs()` still
  differs on every start) and counts from there. It turns negative only after the same program
  has run for at least 21.7 days without a break. Differences (`MilliSecs() - t0`) stay right
  across the wrap, as in Blitz3D; `If MilliSecs() - until < 0` is the check that survives it.
  To test a program at the wrap, set the environment variable `BLTZNXT_MILLISECS_START`, for
  example to `2147480000`: `MilliSecs()` then turns negative after 3.6 seconds. (BUG-247)

The full reasoning is in [ROADMAP3D.md](ROADMAP3D.md), section
"Richtlinie: Was exakt stimmen muss und was besser werden darf".

---

## Accepted differences

These differ from Blitz3D, but they do not stop an old program from working, so they are not
counted as bugs and are not planned to be fixed:

- **Last digits and rounding.** `ASin`, `ACos` and `Exp` can differ in the last digit
  (BUG-163). After several turns, `EntityRoll` may report -180 where Blitz3D reports 180 —
  the same orientation — and angles can differ in the last digits, because Blitz3D stores
  rotations as quaternions (BUG-150).
- **Order of evaluation.** A call that deletes or changes an object may run after the rest of
  the expression: in `F(w) + (w = Null)`, where `F` deletes `w`, the comparison can see `w`
  before the call. Blitz3D does not fix the order either. Put such a call into its own
  statement. (BUG-180)
- **Legacy model formats.** `.3ds` models number their vertices differently and have
  normalised normals (BUG-135); some `.x` models list their surfaces in a different order
  (BUG-146); texture paths with a directory part inside `.x` files are resolved relative to
  the model (BUG-76).
- **The window title** is "BLTZNXT" when the program sets no `AppTitle`; Blitz3D leaves it
  empty. (BUG-147)
- **`CallDLL`** does nothing and returns 0 — part of the decision not to support userlibs
  (see above). (BUG-123)
- **Array bounds are always checked.** An index outside an array ends the program with
  "Array index out of bounds" (`Dim`) or "Blitz array index out of bounds" (`Local a[3]`).
  Blitz3D does this only with debugging enabled; without it, such a program read or wrote
  foreign memory and often went on.
- **Invalid programs that Blitz3D rejects may be accepted.** A program that ran in Blitz3D
  never hits these: division by a constant zero (BUG-75), a constant index outside a fixed
  array (BUG-78), `Global x`
  after `x` has been used (BUG-81), two functions with the same name (BUG-138), the same
  `Local` declared twice (BUG-161).

---

## Missing commands

All of Blitz3D's commands are available since the Network Update (2026-10-27): the last 14
were the DirectPlay commands, rebuilt on BlitzNext's own protocol (see [NETWORKING.md](NETWORKING.md)).
`blitzcc -k` lists everything that is available; the comparison is between `blitzcc +k` of
Blitz3D 1.108 and `blitzcc -k`.

`Stop` pauses the program only when it runs in the debugger ([DEBUGGING.md](DEBUGGING.md)).
Otherwise the program goes on, where Blitz3D suspends it until its window is activated again.
`RuntimeStats` reports the number of living objects in a debug build and does nothing in a release
build.

---

## Umlauts and other non-ASCII characters

Blitz3D strings and source files use the Windows code page (Windows-1252 on Western
systems), so `ä`, `ö`, `ü`, `ß`, `é` and the like work everywhere in Blitz3D. BlitzNext
handles them the same way: in paths, `Include` names, file and folder names, text drawn
with a font, the window title and the console.

---

## Language and compiler

- **`Dim` inside an `If`, `While`, `For` or `Select` block of the main program** fails in the
  C++ compiler. *Workaround:* move the `Dim` to the top level. (WEAK-05)
- **Some errors are reported by the C++ compiler** instead of with a Blitz-style message,
  pointing into generated code. Every such case listed on this page is a bug. (WEAK-14)
  One that only invalid programs hit: an array with the same name as a constant
  (`Const SIZE = 4 : Dim size(3)`) — Blitz3D reports `Duplicate identifier`, here the C++
  compiler fails. Names in Blitz are not case-sensitive. (BUG-183)

---

## 3D graphics

The 3D layer is under active development — see [ROADMAP3D.md](ROADMAP3D.md). Besides the
[missing commands](#missing-commands):

- **`RenderWorld tween` and `CaptureWorld` do not interpolate.** Programs that use Blitz3D's
  render tweening draw the state of the last `UpdateWorld` instead of a blend between the two
  last captures. Movement and animation look less smooth at low update rates, but the game
  logic is the same. (3D-19)
- **Surfaces of `.x` and `.3ds` models keep file order.** Blitz3D sorts the surfaces of a
  loaded mesh by its brushes' render state; `.b3d` does this already, `.x` and `.3ds` still
  number surfaces in the order the materials appear. `GetSurface(mesh, n)` can pick a
  different surface on models with several materials. (3D-19)
- **No cube map textures.** Texture flag 128 is ignored, and `SetCubeFace` and `SetCubeMode`
  do nothing: a cube map texture is used as a plain texture, so reflections made with it look
  wrong. Sphere maps (flag 64) work.
- **`TextureBlend` mode 4 (Dot3) multiplies.** Dot3 bump mapping needs a light direction per
  pixel that BLTZNXT does not compute; the layer is multiplied like mode 2 instead.

---

## Platform and tooling

- **Steam support is experimental.** The commands of the Steam plugin were tried against Valve's
  test app 480 on Windows with the real Steam client. Not tested: sending scores to a leaderboard
  (public and permanent), `SteamRestart`, a game started by Steam, a real upload with `steamcmd`,
  Auto-Cloud, Linux with the Steam client and the Steam Deck. All of these need an App ID of our
  own. See [STEAM_GUIDE.md](STEAM_GUIDE.md); reports are welcome.
- **Linux is experimental.** `build_linux.sh` builds the compiler and SDL3 natively, and text,
  2D and 3D programs run (tested on Ubuntu 24.04 under WSL2, see `LINUX_PORT.md`). Paths
  written the Windows way (`"Media\Pic.PNG"` for `media/pic.png`) are found: backslashes
  become slashes, and a name that does not exist as written is looked up ignoring case. Strings
  stay Windows-1252 as under Windows and are converted to UTF-8 for file names, the terminal,
  window titles and fonts; output into a file or pipe stays byte for byte as under Windows.
  A source file saved as UTF-8 by a Linux editor keeps its string literals in UTF-8, so `Len`
  counts an umlaut as two characters there. Known differences on Linux:
  - no gamma (`SetGamma`/`UpdateGamma` do nothing), no MIDI (`PlayMusic` with a `.mid`
    file), no movies (`OpenMovie` returns 0);
  - fonts come from fontconfig. Install `fonts-liberation` for Arial, Times New Roman and
    Courier New with the same measurements; without it a different font stands in. The
    default font is a monospaced font 13 pixels high in place of the Windows bitmap font
    "Courier", and `FontWidth` is the width of "M", not the widest character as under
    Windows;
  - the list server of the Net commands needs `libcurl.so.4` for `https://` addresses;
  - under WSL (Windows 11, WSLg) the driver ignores the swap interval in 3D, and a
    mouse-look game gets its mouse movement the wrong way round. The runtime detects both
    and makes up for them: `Flip` keeps the screen's refresh rate itself (BUG-239), and a
    reversed mouse axis is turned round (BUG-237). The first half second of a program can
    still run unpaced and the first few mouse movements the wrong way.

  The BLTZNXT IDE runs natively on Linux from the source tree (`ide/start-linux.sh`, needs
  Node.js 18 or newer); under Wine it does not start. A text program that reads with `Input$`
  waits forever when started from the IDE on Linux: it gets no terminal there, while on
  Windows it opens its own console. (WEAK-24)
- **Compiling takes longer than in Blitz3D**, which needed a fraction of a second: about one second
  for a few lines, two to eight seconds for a game. In a checkout, the first build also compiles the
  runtime once. (WEAK-29)
- **In the Blitz3D IDE there is no debugger.** BLTZNXT runs from the original IDE (README,
  "Using the Blitz3D IDE"), but without stepping or a variable view. Programs always run with
  BLTZNXT's runtime checks and stop with a message; with the IDE's debug switch on, the message
  names the file and the line.
- **The BLTZNXT IDE (`ide/`) is a work in progress.** You can write, save, build (F5/F6/F7),
  create executables and debug programs in it; it has no help browser yet (`ide/PLAN.md`, P4).
- **On Linux, the debugger does not always bring the game back to the front.** After *Continue*, the
  desktop decides which window gets the focus.
