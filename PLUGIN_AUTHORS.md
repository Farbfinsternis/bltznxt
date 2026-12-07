# Writing BLTZNXT plugins

A plugin adds commands and constants to BLTZNXT: a program calls them like built-in
commands, and the IDE colours and completes them. Plugins are libraries (`.dll` on Windows,
`.so` on Linux) with a plain C interface, so any language that can export a C function
works: C, C++, Rust, Zig, FreePascal … Closed-source and commercial plugins are allowed.

Plugins replace the userlibs (`.decls`) of Blitz3D, which BLTZNXT does not support.

> **Plugin ABI 1 is frozen.** A plugin built against it keeps working with every later
> BLTZNXT version, without being rebuilt. Nothing in `bltznxt_plugin.h` changes any more;
> new things come as new fields at the end of a struct or as new interfaces, which an
> older plugin never sees.

## Quick start

`sdk/plugin_template/` is a complete plugin to copy:

| File | |
|---|---|
| `myplugin.c` | commands, constants, objects with handles, hooks |
| `build.bat` | builds it on Windows with the MinGW that comes with BLTZNXT |
| `build.sh` | builds it on Linux (gcc) or in Git Bash |
| `test.bb` | a program that uses it |

1. Run `build.bat` (or `./build.sh`). It puts the library into `plugins/myplugin/` and runs
   `blitzcc -plugin-check --write` on it, which checks it and writes `myplugin.bltzplug`
   (see [The description file](#the-description-file)).
2. Open `test.bb` in the IDE and run it.
3. Rename it: folder, file names, `PLUGIN_NAME`, `PREFIX` and every command and constant.

All you need from BLTZNXT is the header `src/compiler/bltznxt_plugin.h` (zlib license, like
the template). It works with C89/C99 and C++.

## The rules

They never change.

1. **Plain C at the boundary.** No C++ classes, no exceptions, no `std::` types cross it.
2. **One export**, `bltz_plugin_entry`. Everything else goes through tables.
3. **Every struct starts with its size** and only ever grows at the end. Fill in `size`
   with `sizeof` of the struct you compiled against. A host that knows more fields treats
   the missing ones as "not set"; a host that knows fewer reads only what it knows.
4. **Host services are versioned interfaces** you ask for by name and version
   (`"bltz.core", 1`). A published interface never changes; a change is a new version.
5. **Whoever allocates, frees.** A string you return is copied by the host at once. A
   pointer the host gives you is valid only until your command returns.
6. **Main thread only.** Commands, hooks and host functions run on the program's main
   thread. Your own threads may collect events, but only the main thread hands them over.
7. **Ask for what you need.** An interface the host does not have is `NULL`, never a crash.

## The description

`bltz_plugin_entry(host)` returns a description of the plugin and **starts nothing**: no
network, no files, no windows, no threads. `blitzcc -plugin-check` calls it with
`host->mode == BLTZ_DESCRIBE` to check it and write the description file; a running program
calls it with `BLTZ_RUN`.

```c
static const bltz_plugin plugin = {
  sizeof(bltz_plugin), BLTZ_PLUGIN_ABI,
  "myplugin",        /* name: folder and file name */
  "1.0.0",           /* your version, for display */
  "MyPlug",          /* prefix of every command and constant */
  sizeof(bltz_command), command_count, commands,
  &hooks,            /* or NULL */
  ship_files,        /* or NULL */
  sizeof(bltz_constant), constant_count, constants,
};

BLTZ_PLUGIN_ENTRY {
  core = host->get_interface(BLTZ_CORE, 1);
  if (!core) return NULL;          /* NULL refuses loading */
  return &plugin;
}
```

**Name.** The library is `<name>.dll` / `<name>.so` (no `lib` in front) in a folder
`<name>/`, and the description reports the same name.

**Prefix.** Blitz has no namespaces. Every command and constant starts with the plugin's
prefix (at least two characters), and BLTZNXT promises not to add built-in commands that
start with a prefix in use. Choose one that is your own: `-plugin-check` warns when built-in
commands already start with it (`Entity…`, `Sound…`). Known prefixes so far: `Steam` (the
Steam plugin in `sdk/steam`), `TestPlug` and `MyPlug` (tests and template).

## Commands

```c
{ sizeof(bltz_command), "MyPlugAdd", "%", "a%,b%", "Adds two numbers", cmd_add }
```

| Field | |
|---|---|
| name | starts with the prefix |
| ret | `"%"` int, `"#"` float, `"$"` string, `""` nothing (a statement) |
| params | comma list: `name` plus `%`, `#` or `$` (no sign: int). `name%=5` or `name$="x"` has a default, `name%?` defaults to 0 / 0.0 / "". Optional parameters come last. |
| help | one line, shown by the IDE while typing |
| fn | `void fn(bltz_call *call)` |

Every command has the same C signature. The host checks the number of arguments when it
compiles, converts each argument to the declared type, fills in defaults, and calls you.
You read and answer through `bltz.core`:

```c
static void cmd_add(bltz_call *c) {
  core->return_int(c, core->arg_int(c, 0) + core->arg_int(c, 1));
}
```

Index arguments from 0. Use the `return_*` that matches `ret`; without a result the
command returns 0, 0.0 or "".

## Constants

```c
{ sizeof(bltz_constant), "MyPlugAnswer", "%", 42, 0.0f, NULL },
{ sizeof(bltz_constant), "MyPlugTitle",  "$", 0,  0.0f, "My plugin" },
```

A program uses them without `Const`. Only the field that matches `type` counts. The value
is compiled into the program, so a program that uses only constants does not need the
plugin at run time. A program that declares the same name itself (`Const`, `Global`,
`Local`, `Dim`, a parameter) keeps its own: a constant you add in a later version never
breaks an existing program.

## Strings

At the boundary strings are UTF-8 and end with NUL. Programs work in Windows-1252; the
host converts both ways. A character that does not exist in Windows-1252 (a CJK name, an
emoji) reaches the program as `?`.

`arg_string(call, index, &len)` gives the bytes and their length; `return_string(call,
utf8, -1)` takes a NUL-terminated string (or a length).

## Host interfaces

Fetch them in `bltz_plugin_entry` and keep the pointers.

| Interface | What it gives |
|---|---|
| `bltz.core` 1 | arguments, results, `error`, `log`, BLTZNXT version, platform |
| `bltz.bank` 1 | the memory of a program's bank (`access`), new banks (`create`) |
| `bltz.handle` 1 | handle numbers for your own objects, checked by the host |
| `bltz.window` 1 | the native window (`HWND`, X11 window, `wl_surface`) |

**Errors.** `core->error(call, "message")` reports a runtime error like a built-in command
does, and the program ends. It returns, so clean up and return from the command; the host
reports the error afterwards. `core->log` writes a line where `DebugLog` writes.

**Banks.** A bank parameter is an int (`bank%`). `bank->access(call, h, &size)` gives its
memory, valid until the command returns. An invalid handle gives `NULL` and the error "Bank
does not exist".

**Handles.** Never give a program a raw pointer. Register the object and return the
number:

```c
int32_t h = handle->create(call, "MyPlugCounter", object);   /* never 0 */
counter *k = handle->get(call, "MyPlugCounter", h);          /* NULL + runtime error if wrong */
free(handle->release(call, "MyPlugCounter", h));             /* the handle is gone */
```

A wrong, released or foreign handle becomes the error "MyPlugCounter does not exist"
instead of a crash. `find` checks without an error. Free what is left in `unload`.

**Window.** `window->native(&system, &display)` returns the window, the name of the window
system and the connection to it:

| system | window | display |
|---|---|---|
| `"win32"` | `HWND` | `HINSTANCE` |
| `"x11"` | the `Window` number, cast to a pointer | `Display *` |
| `"wayland"` | `struct wl_surface *` | `struct wl_display *` |

While there is no window you get `NULL`, `""` and `NULL`. Ask each time: `Graphics` and
`EndGraphics` replace the window. Treat a system name you do not know like no window
(macOS will add one).

## Lifecycle

All hooks are optional.

| Hook | When |
|---|---|
| `load` | before the program's first line, only if it uses one of your commands |
| `frame` | in every `Flip`, and while the program waits (`Delay`, `WaitKey`, `WaitTimer`, `VWait`, `WaitMouse`, `WaitJoy`) |
| `unload` | at the end of the program, also after `End` and after a runtime error |

Use `frame` to pump a service's callbacks. Not every wait calls it (`Input`, and `WaitKey`
without a window on Linux, do not); a service that needs callbacks there gets them at your
next command.

**A service with settings starts in a command of its own.** `load` runs before the program
can tell you anything. A service that needs an app ID, a key or a user choice gets a
command such as `SteamInit%(appid%)` that the program calls first; it returns whether the
service runs, and a second command can say why not. Keep `load` for services without
settings.

**Missing services are not fatal.** If the service is not there (Steam not running, no
network), let the program run: your commands report "not available" through their results,
not through `error`.

Blitz has no function pointers, so there are no callbacks into the program. Collect events
and offer commands to fetch them (`SteamNextEvent%()`, `SteamEventValue%()` …), the way
`RecvNetMsg` works.

## Where plugins live

`blitzcc` looks for `plugins/<name>/` next to the source file first, then in the `plugins/`
folder of BLTZNXT. The folder holds the library (`<name>.dll`, `<name>.so`) and its
description file `<name>.bltzplug`. A library lying directly in `plugins/` is ignored
(blitzcc warns). When a program uses a plugin, `blitzcc -o` copies the plugin and its `ship_files`
next to the executable; a program without plugin commands does not depend on any plugin.

A program looks for its plugins only in its own folder (not the working directory, not
`PATH`). A missing plugin is a clear message naming it and the place it looked for it.

**A plugin next to the source needs the user's OK.** Someone who downloads a project with
your plugin in it gets a message instead of a program until they allow it (the IDE asks; on
the command line it is `blitzcc -trust-plugin plugins/<name>`). The approval covers the
library and the `ship_files` as they are: when you ship a new build, users are asked again.
A plugin in BLTZNXT's `plugins/` folder needs no approval. `-plugin-check --write` allows the
plugin it writes the description for, so your own builds just work on your machine. Tell your
users in the readme what your plugin does and where its source or its official download is,
so they can decide.

`ship_files` must not name BLTZNXT's own SDL libraries (`SDL3.dll`, `libSDL3.so.0` …), and no
file may replace the program, the SDL or a file of another plugin the program uses; blitzcc
refuses to build then.

## The description file

BLTZNXT never runs plugin code while someone edits or compiles a program. The compiler and
the IDE do not load your library; they read `plugins/<name>/<name>.bltzplug`, a JSON file
with your commands, constants, hooks and `ship_files`, and the SHA-256 of the library it was
made from and of every file in `ship_files`. Your code runs only when a program that uses
the plugin starts.

Write it with

```text
blitzcc -plugin-check --write plugins/myplugin
```

after every build (the template's build scripts do it), and ship it with the plugin. This
loads your library once, on your machine, and allows the plugin there (see
[Where plugins live](#where-plugins-live)). If the library or a file in `ship_files` changes
and the description file does not, blitzcc ignores the plugin with a warning that says how to
fix it.

- **Windows and Linux in one folder:** run `--write` on each system. The file keeps the hash
  of the other system's library as long as the description stays the same.
- **Don't edit it by hand.** The compiler checks it by the same rules as a description from
  the library, and at start a program compares the commands it uses with the library's own
  description: a file that does not match is an error message, not a crash.

A plugin is a program: once a program that uses it runs, it can do whatever the user's
account can do. Tell your users where your plugin comes from, and recommend that they
install plugins only from people they trust. `-plugin-check` runs a plugin's code as well;
use it on your own plugins. To allow a plugin without running anything, there is
`blitzcc -trust-plugin <folder>` (and `-untrust-plugin` to take it back); it shows the hashes
of the files it allows.

## Dependencies

Your library runs next to a program that does not carry the MinGW, Visual C++ or other
runtime DLLs. So:

- **MinGW:** link with `-static`. Otherwise the plugin needs `libwinpthread-1.dll` or
  `libstdc++-6.dll`, which are not next to the program.
- **MSVC:** link the C runtime statically (`/MT`), or ship it.
- **Other libraries** (like `steam_api64.dll`): put them into the plugin folder **and** name
  them in `ship_files`, so they are copied next to the program:

  ```c
  static const char *const ship_files[] = { "steam_api64.dll", NULL };
  ```

  On Windows the plugin finds them next to itself. On Linux, link with
  `-Wl,-rpath,'$ORIGIN'`.

## Checking a plugin

```text
blitzcc -plugin-check plugins/myplugin
```

loads the plugin (`BLTZ_DESCRIBE`, see [The description](#the-description)) and shows its commands,
constants, hooks and files. It reports what is wrong: a command without the prefix, a name that clashes with a
built-in command or a keyword, a missing help text, a file in `ship_files` that is not
there. It also lists the libraries the plugin depends on and names the one that is missing,
or the one that is in the folder but not in `ship_files`. Last it says whether
`<name>.bltzplug` is up to date; with `--write` it writes it. The exit code is 1 when there
are errors.

`blitzcc -plugin-list [file.bb]` prints all plugins it finds as JSON (the IDE reads it). Like
the compiler, it reads only the description files.

## Compatibility

- Build against the newest `bltznxt_plugin.h`; fill in every `size` with `sizeof`.
- A plugin with a newer ABI than the host is refused with both versions in the message,
  never loaded and then crashed. So is a plugin built for the unreleased preview ABI 0:
  rebuild it against this header.
- Two plugins with the same command or constant only clash when a program uses that name;
  an installed plugin never breaks a program that does not use it. A function of the
  program with the name of a plugin command is always an error.
- If a later version of your plugin drops a command, programs that use it report the
  missing command at start, by name. Adding commands and constants is always safe.

## License

`bltznxt_plugin.h` and the template are under the zlib license, like BLTZNXT itself: use them for anything, also
in closed-source and commercial plugins.
