# Debugging

BLTZNXT has a debugger, on Windows and Linux. It stops your program where you want, runs it
statement by statement and shows what is in your variables. A runtime error stops at the place
where it happens. The debugger is part of the BLTZNXT IDE, and it is on from the start.

## Quick start

1. Open a program in the IDE and click into the margin left of a line number, or press **F9**. A
   dot marks the breakpoint.
2. Press **F5**. The program runs until it reaches that line, then the IDE comes to the front and
   the line is highlighted. The line has not run yet.
3. Look at the variables on the right. Press **F10** to run one statement, **F5** to go on.

*Program > Debug Enabled?* has to be ticked, which it is unless you turned it off.

| Key | |
|---|---|
| **F5** | Run the program; while it is stopped: continue |
| **Shift+F5** | End the program |
| **F9** | Set or remove a breakpoint |
| **F10** | Step over: run one statement, function calls as a whole |
| **F11** | Step into: go into the function that is called |
| **Shift+F11** | Step out: run until the function returns |
| **F12** or **Ctrl+click** | Go to the definition of a function, type, field, variable or label |

The same commands are in the *Debug* menu, and while a program runs in the debugger also in the
toolbar. *Debug > Pause* stops a running program wherever it is, also inside `Delay`, `WaitKey` or an
endless loop. Only a command that waits for text (`Input$`) has to finish first.

## Stopping

**Breakpoints** can be set and removed at any time, also while the program runs, and in `Include`
files too. They move along when you edit, they are still there the next day, and they are never
written into your `.bb` file. On a line without a statement, a breakpoint moves to the next one when
the program starts. A hollow dot means that the running program has no statement there.

**`Stop`** in the source works as in Blitz3D. With a condition in front it is a conditional breakpoint:

```blitz
If player\health < 0 Then Stop
```

Without a debugger `Stop` does nothing, so a forgotten one cannot hang your finished game.

**Runtime errors** stop the program before it ends. The message appears above the line, and you can
look at all variables and calls. Then F5 ends the program.

While a program is stopped, its sound is silent and its window can still be moved. If it had hidden
or caught the mouse pointer, the pointer is free. `MilliSecs`, timers and `Delay` stand still, so a
game that moves things by elapsed time does not jump afterwards. Keys and clicks made in the
meantime are dropped. In a network game the others see you frozen, and after a while you are out.

## Looking at values

**Variables** shows the local and global variables, the constants, and for each type the list of all
its objects. Click to open an object or an array, as deep as you like. Values that changed since the
last stop are highlighted.

**Double-click a value to change it.** Numbers and strings can be changed, objects can be set to
`Null`. After a runtime error you can only look.

**Watch** keeps expressions in view: type one into the field, or select it in the editor and choose
*Add to Watch* from the context menu. An expression is a variable, a field or an array element, such
as `player\target\health` or `map(x, y + 1)`. Functions are never called, because looking at a value
must not change the program.

**Hold the mouse pointer over a variable** in the editor to see its value.

**Call stack** shows which function was called from where. Click a line to see the caller and its
local variables.

**Debug log**, a tab next to *Output*, shows what the program writes with `DebugLog`. `RuntimeStats`
writes the number of living objects there.

## Good to know

- **A debug build is slower.** Most programs do not show it. Tight loops can take up to twice as
  long. Untick *Debug Enabled?* to see the real speed.
- **Programs run in a window in the debugger**, even when they ask for full screen. Otherwise a
  stopped game would cover the IDE. An option under *File > Settings… > Program* allows full screen.
- ***Create Executable…* never contains the debugger**, nor the names of your files and functions.
- **If you edit while the program runs**, it still runs the old version, and the IDE says so.
- **One program at a time.** If you start a second one, the first goes on without the debugger.
- You cannot change code in a running program, step backwards, or step into built-in commands and
  plugins.

## Without the IDE

`blitzcc -d game.bb` makes a debug build. A runtime error then names the file, the line and the calls
that led there, on stderr:

```
Runtime Error: Object does not exist (parts/doors.bb, line 4)
  in OpenDoor (parts/doors.bb, line 4)
  in main program (game.bb, line 6)
```

The Blitz3D IDE gets the same message when its debug switch is on. It has no debugger for BLTZNXT
programs.

### For authors of other editors

A debug build speaks the [Debug Adapter Protocol](https://microsoft.github.io/debug-adapter-protocol/),
the one VS Code uses. There is no ready-made extension for another editor, but this is all it needs:

1. Listen on a free port on `127.0.0.1`.
2. Start the program with `BLTZNXT_DEBUG=<port>:<token>` in its environment. The token is any random
   text. The program connects and never listens itself.
3. The first line it sends is `BLTZNXT-DEBUG 1 <token>`, ended by CR LF. Close the connection if the
   token is wrong.
4. From there on both sides speak DAP. The first statement waits for `configurationDone`.

Supported requests: `initialize`, `launch`, `attach`, `setBreakpoints`, `setExceptionBreakpoints`,
`configurationDone`, `threads`, `stackTrace`, `scopes`, `variables`, `setVariable`, `evaluate`,
`continue`, `next`, `stepIn`, `stepOut`, `pause`, `terminate`, `disconnect`. `launch` takes
`stopOnEntry` and `fullscreen`. `continue` takes `front`, an addition to the protocol: on Windows the
program first puts its window right behind the one in front, so that it comes up when the editor
gives up the focus.

When the connection ends, the program goes on without the debugger. The design is described in
[DEBUGGER.md](DEBUGGER.md) (German).
