BLTZNXT @VERSION@  -  "The Debugger Update"  (Windows 64-bit)
==========================================================

BlitzNext is the successor to Blitz3D: a compiler that turns Blitz3D (.bb) programs
into native Windows executables, and now an IDE to write them in.

This package is self-contained. You need Windows 10 or 11 (64-bit) and nothing else:
the compiler, the C++ toolchain it uses, SDL3 and the IDE are all inside.

Getting started
---------------
1. Unpack the ZIP anywhere (a path without special characters is best).
2. Double-click "BLTZNXT IDE.bat" (or ide\BLTZNXT IDE.exe).
3. File > Open Folder... and choose samples\friendlyfire, open friendlyfire.bb, press F5.
   A build takes a few seconds; the Output tab shows what the compiler does.

Windows may show a "SmartScreen" warning the first time: the programs are not
code-signed. Choose "More info" > "Run anyway".

The IDE
-------
It follows the original Blitz3D IDE (same menus and keys) and adds more:

  F5  Run program            F6  Run program again      F7  Check for errors
  Shift+F5  Stop program     Ctrl+B  File sidebar       Ctrl+Alt+B  Jump list
  F9  Breakpoint             F10 / F11  Step over/into  F12  Go to definition
  Ctrl+,  Settings           Ctrl+Shift+O  Go to function, type or label
  File > Open Folder...      Program > Create Executable...

- Debugger: click into the margin next to a line number to set a breakpoint, press F5,
  then step through the program and look at its variables. DEBUGGING.md is the guide.
- Completion knows your own functions, types, fields, constants and variables, also
  from Include files, and shows the parameters while you type.
- A jump list on the right (functions, types, labels, constants, globals), and code
  folding for functions, types, blocks and runs of comment lines.
- Themes: every colour of the editor and the window, bold, italic and underline, set
  on the settings page. Themes and translations can be shared as .bltzpkg packages.
  English and German are built in.
- Projects (File > New Project...): F5 always builds the main file, and the program
  gets its own icon and version information.
- Right-click in the file sidebar: new file or folder, rename, delete (into the
  Recycle Bin), show in the file manager, copy the path.

Without a project, a program is bound to the folder of its source; new, untitled
tabs can be run without saving. Programs run in the folder of their source file.
Not there yet: a help browser (F1). See KNOWN_ISSUES.md in the
repository for everything that does not yet behave like Blitz3D.

Multiplayer
-----------
Blitz3D's 14 network commands (StartNetGame, JoinNetGame, SendNetMsg, ...) work again,
on BlitzNext's own protocol instead of DirectPlay: in the local network and over the
internet, over IPv4 and IPv6. StartNetGame shows no dialog; it finds a game or hosts
one. samples\netchat is a small chat built on them. NETWORKING.md in the repository
explains the differences and every connection a program makes.

Plugins
-------
Plugins add commands and constants to the language, the way userlibs did in Blitz3D,
but as 64-bit libraries with a checked, stable interface (plugin ABI 1). Put a plugin
into plugins\<name>\ next to your source file, or into plugins\ of this package for
every program; the IDE then colours and completes its commands. To write one, start
with sdk\plugin_template (build.bat builds it with the compiler in this package) and
read PLUGIN_AUTHORS.md.
The compiler and the IDE read only the plugin's description file <name>.bltzplug and
never run plugin code; that runs only in a program that uses the plugin. A plugin is
a program like any other: install plugins only from people you trust.
A plugin that came with a project (plugins\ next to the source) is used only after you
allow it: the IDE asks when you run the program, or use
  bin\blitzcc -trust-plugin <plugin folder>
Plugins in plugins\ of this package need no approval.

Passing on a game
-----------------
With a project open, Program > Create Game Folder... in the IDE makes a folder with
everything the game needs and nothing else: the program, its libraries, the files you
listed in the project settings, and the license texts of the software in it. Zip it or
upload it as it is. Without the IDE, copy the program with the libraries next to it, your
files, and the texts from sdk\licenses\common and sdk\licenses\windows.

Steam (experimental)
--------------------
Commands for Steam (achievements, stats, cloud saves, leaderboards, the overlay) come
from a plugin that is built on your computer with your copy of Valve's Steamworks SDK,
1.65 or newer; Valve does not allow passing the SDK on. In the IDE: Program > Set Up
Steam (experimental)... Without the IDE:
  sdk\steam\build.bat <sdk folder>
samples\steam has small programs that use Valve's test app 480. They need a running
Steam client. With a project open, Program > Upload to Steam (experimental)... checks
the game folder and uploads it with Valve's steamcmd, a trial run first.
STEAM_GUIDE.md is the guide. Steam support is experimental: no game has gone all the
way through Steam with BLTZNXT yet. Please report how it went:
https://github.com/Farbfinsternis/bltznxt/issues
BLTZNXT is not affiliated with Valve.

The compiler on its own
-----------------------
    bin\blitzcc.exe hello.bb

writes hello.exe next to the source. "bin\blitzcc.exe -h" lists the options.
As in Blitz3D, "Graphics w,h" without a mode opens full screen; built with
"bin\blitzcc.exe -d" it opens a window. Set BLTZNXT_WINDOWED=1 to keep every
program in a window.
The compiler finds its toolchain, headers and libraries relative to bin\, so the folder
can be moved or copied as a whole. The Blitz3D IDE can also use it as its compiler
(see the repository README).

What is in the package
----------------------
  bin\              blitzcc.exe and the DLLs it needs
  ide\              the IDE (an Electron application)
  tools\mingw64\    the C++ compiler blitzcc uses (a reduced MinGW-w64 / GCC build)
  src\, libs\       the runtime (compiled ahead in libs\runtime) and the SDL3 libraries
                    the programs are built with
  samples\          Friendly Fire, a small Quake III style arena shooter written in Blitz3D,
                    and Netchat, a chat that shows the network commands;
                    steam\ needs the Steam plugin (see above)
  examples\         more small programs
  sdk\              the plugin template; PLUGIN_AUTHORS.md explains how to write plugins;
                    the source of the Steam plugin; license texts for your games
  DEBUGGING.md      how to use the debugger
  STEAM_GUIDE.md    Steam in your game, and how to get it onto Steam
  plugins\          plugins for every program (empty at first)
  LICENSES\         license texts of the bundled software

Project page, source and issues: https://github.com/Farbfinsternis/bltznxt

Licenses
--------
BLTZNXT is under the zlib license (LICENSES\BLTZNXT-LICENSE.txt). Programs you build
with it are yours: sell them or keep their source closed, without naming BLTZNXT. The
music, sounds, graphics and fonts of the example games and the BLTZNXT logos are not
covered by it. Bundled: SDL3 and SDL3_ttf (zlib), stb, dr_mp3 (public domain / MIT),
JSON for Modern C++ (MIT), Electron and Chromium (MIT and others, see ide\LICENSE and
ide\LICENSES.chromium.html), Monaco Editor (MIT), and MinGW-w64 / GCC (GPL with the
GCC Runtime Library Exception; tools\mingw64\version_info.txt names the build, whose
source is available from https://winlibs.com). The GCC runtime exception lets you
distribute programs built with it under your own terms.
