/*
 * bltznxt_plugin.h - the BLTZNXT plugin interface
 *
 * ABI 1, frozen: a plugin built against it keeps working with every later
 * BLTZNXT version, without being rebuilt. What is published here never
 * changes; new things come as new fields at the end of a struct or as new
 * interfaces. Guide: PLUGIN_AUTHORS.md; concept: PLUGINS.md.
 *
 * Copyright (c) 2026 the BLTZNXT authors
 *
 * This software is provided 'as-is', without any express or implied
 * warranty. In no event will the authors be held liable for any damages
 * arising from the use of this software.
 *
 * Permission is granted to anyone to use this software for any purpose,
 * including commercial applications, and to alter it and redistribute it
 * freely, subject to the following restrictions:
 *
 * 1. The origin of this software must not be misrepresented; you must not
 *    claim that you wrote the original software. If you use this software
 *    in a product, an acknowledgment in the product documentation would be
 *    appreciated but is not required.
 * 2. Altered source versions must be plainly marked as such, and must not be
 *    misrepresented as being the original software.
 * 3. This notice may not be removed or altered from any source distribution.
 */

/*
 * The rules (they never change, see PLUGINS.md):
 *
 *  1. Plain C at the boundary: no C++ classes, no exceptions, no std:: types.
 *  2. One exported entry point, bltz_plugin_entry(). Everything else is
 *     exchanged through tables.
 *  3. Every struct starts with its own size and only ever grows at the end.
 *     Fill in `size` with sizeof() of the struct you compiled against.
 *  4. Host services come in versioned interfaces, fetched by name and
 *     version with get_interface(). A published interface never changes.
 *  5. Whoever allocates memory frees it. Strings you return are copied by
 *     the host at once; pointers the host gives you are valid only until
 *     your command returns.
 *  6. Only the main thread calls commands, hooks and host functions.
 *  7. Ask for what you need. An unknown interface is NULL, never a crash.
 *
 * Strings at the boundary are UTF-8 and NUL-terminated. Every command and
 * constant name starts with the plugin's prefix.
 */

#ifndef BLTZNXT_PLUGIN_H
#define BLTZNXT_PLUGIN_H

#include <stdint.h>

#define BLTZ_PLUGIN_ABI 1

#if defined(_WIN32)
#  define BLTZ_EXPORT __declspec(dllexport)
#else
#  define BLTZ_EXPORT __attribute__((visibility("default")))
#endif

#ifdef __cplusplus
#  define BLTZ_EXTERN_C extern "C"
extern "C" {
#else
#  define BLTZ_EXTERN_C
#endif

/* What the host is doing when it calls bltz_plugin_entry(). */
enum {
  /* blitzcc -plugin-check only wants the description (to check the plugin
     and write <name>.bltzplug; the compiler and the IDE read only that file).
     The plugin must not start anything: no network, no files, no windows,
     no threads. */
  BLTZ_DESCRIBE = 1,
  /* A program is running. The plugin starts its work in hooks->load. */
  BLTZ_RUN = 2
};

/* One call of a command. Opaque: read it with the bltz.core interface. */
typedef struct bltz_call bltz_call;

typedef void (*bltz_fn)(bltz_call *call);

typedef struct bltz_host {
  uint32_t size;
  uint32_t abi;    /* BLTZ_PLUGIN_ABI of the host */
  uint32_t mode;   /* BLTZ_DESCRIBE or BLTZ_RUN */
  /* Returns the interface, or NULL if this host does not have it. */
  const void *(*get_interface)(const char *name, uint32_t version);
} bltz_host;

/*
 * A command, written like the built-in ones:
 *
 *   name    "SteamAchievement" - must start with the plugin's prefix
 *   ret     "%" int, "#" float, "$" string, "" none
 *   params  comma list of name + type, e.g. "name$,unlock%=1,scale#?"
 *           "=value" or "?" makes a parameter optional ("?" = 0, 0.0, "");
 *           optional parameters come last
 *   help    one line for the IDE that says what the command does, e.g.
 *           "1 if the achievement is unlocked" (the IDE shows the
 *           parameters itself)
 */
typedef struct bltz_command {
  uint32_t size;
  const char *name;
  const char *ret;
  const char *params;
  const char *help;
  bltz_fn fn;
} bltz_command;

/*
 * A constant, used in a program like a built-in one (no Const needed):
 *
 *   name    "SteamEventOverlay" - must start with the plugin's prefix
 *   type    "%" int, "#" float, "$" string
 *   the value field matching the type; the others are ignored
 *
 * A program that declares the same name itself (Const, Global, Local, Dim,
 * a parameter) keeps its own: a new constant in a later plugin version never
 * breaks an existing program.
 */
typedef struct bltz_constant {
  uint32_t size;
  const char *name;
  const char *type;
  int32_t int_value;          /* "%" */
  float float_value;          /* "#" */
  const char *string_value;   /* "$", UTF-8 */
} bltz_constant;

/* All hooks are optional (NULL). */
typedef struct bltz_hooks {
  uint32_t size;
  /* Before the program's first line, only if the program uses the plugin.
     May fail quietly: the program still starts, the plugin's commands
     report that the service is not available. */
  void (*load)(void);
  /* Once per frame (Flip) and while the program waits (Delay, WaitKey ...).
     The place to pump a service's callbacks. */
  void (*frame)(void);
  /* At program end, after End, after a runtime error. */
  void (*unload)(void);
} bltz_hooks;

typedef struct bltz_plugin {
  uint32_t size;
  uint32_t abi;               /* BLTZ_PLUGIN_ABI the plugin was built with */
  const char *name;           /* folder and file name: "steam" */
  const char *version;        /* "1.2.0", for display only */
  const char *prefix;         /* "Steam" */
  uint32_t command_size;      /* sizeof(bltz_command) */
  uint32_t command_count;
  const bltz_command *commands;
  const bltz_hooks *hooks;    /* may be NULL */
  /* Files that must sit next to the program, NULL-terminated, e.g.
     { "steam_api64.dll", NULL }. May be NULL. */
  const char *const *ship_files;
  /* Constants (may be 0 / NULL). */
  uint32_t constant_size;     /* sizeof(bltz_constant) */
  uint32_t constant_count;
  const bltz_constant *constants;
} bltz_plugin;

/*
 * The only export. Called once with mode BLTZ_DESCRIBE by blitzcc
 * -plugin-check, once with BLTZ_RUN by a program. Keep `host`, it stays valid for
 * as long as the plugin is loaded. Return NULL to refuse loading.
 *
 *   BLTZ_PLUGIN_ENTRY { ...; return &my_plugin; }
 */
#define BLTZ_PLUGIN_ENTRY \
  BLTZ_EXTERN_C BLTZ_EXPORT const bltz_plugin *bltz_plugin_entry(const bltz_host *host)

typedef const bltz_plugin *(*bltz_entry_fn)(const bltz_host *host);

/* ---- Interface "bltz.core", version 1 ------------------------------------ */

#define BLTZ_CORE "bltz.core"

typedef struct bltz_core_v1 {
  uint32_t size;

  /* Arguments, index from 0. Optional parameters arrive with their default
     already filled in, and every argument already has the declared type. */
  int32_t     (*arg_int)(bltz_call *call, int32_t index);
  float       (*arg_float)(bltz_call *call, int32_t index);
  /* UTF-8, NUL-terminated, valid until the command returns. `len` may be
     NULL; it receives the length in bytes. */
  const char *(*arg_string)(bltz_call *call, int32_t index, int32_t *len);

  /* Result. Use the one matching the declared return type. The string is
     copied at once; len < 0 means "up to the NUL". */
  void (*return_int)(bltz_call *call, int32_t value);
  void (*return_float)(bltz_call *call, float value);
  void (*return_string)(bltz_call *call, const char *utf8, int32_t len);

  /* A runtime error, reported like the errors of built-in commands. The
     function returns: clean up and return from the command; the host then
     reports the error. Any result set is ignored. */
  void (*error)(bltz_call *call, const char *utf8);

  /* A line for the debug log (like DebugLog). Any time, also in hooks. */
  void (*log)(const char *utf8);

  /* "0.9.0" and "windows" / "linux" / "macos" */
  const char *(*version)(void);
  const char *(*platform)(void);
} bltz_core_v1;

/* ---- Interface "bltz.bank", version 1 ------------------------------------ */
/*
 * Banks of the program (CreateBank). A bank parameter is an ordinary int
 * parameter ("bank%") holding the handle.
 */

#define BLTZ_BANK "bltz.bank"

typedef struct bltz_bank_v1 {
  uint32_t size;

  /* Start and size of a bank. The pointer is valid until the command
     returns; do not keep it. An empty bank gives a valid pointer and size 0.
     An invalid handle gives NULL and the runtime error "Bank does not exist"
     (reported after the command returns). `size` may be NULL. */
  uint8_t *(*access)(bltz_call *call, int32_t handle, int32_t *size);

  /* A new bank of `size` bytes, all 0, owned by the program like one from
     CreateBank (the program frees it with FreeBank). Returns the handle. */
  int32_t (*create)(bltz_call *call, int32_t size);
} bltz_bank_v1;

/* ---- Interface "bltz.handle", version 1 ---------------------------------- */
/*
 * Handles for the plugin's own objects. The host hands out the numbers and
 * checks them, so a wrong or stale handle in the program is reported like
 * one of a built-in command ("SteamLobby does not exist") instead of
 * crashing the plugin.
 *
 * `kind` names the kind of object, e.g. "SteamLobby"; it appears in error
 * messages. Compared as text, case-sensitive.
 */

#define BLTZ_HANDLE "bltz.handle"

typedef struct bltz_handle_v1 {
  uint32_t size;

  /* Registers `object` (not NULL) and returns a new handle, never 0. */
  int32_t (*create)(bltz_call *call, const char *kind, void *object);

  /* The object behind a handle of this kind. A handle that does not exist,
     was released, or is of another kind gives NULL and a runtime error. */
  void *(*get)(bltz_call *call, const char *kind, int32_t handle);

  /* Like get, and the handle is gone afterwards. Returns the object so the
     plugin can free it. */
  void *(*release)(bltz_call *call, const char *kind, int32_t handle);

  /* The object or NULL, without an error - for commands that accept 0 or
     want to test a handle. */
  void *(*find)(const char *kind, int32_t handle);
} bltz_handle_v1;

/* ---- Interface "bltz.window", version 1 ---------------------------------- */
/*
 * The program's window, for services that attach to it (overlays, input
 * methods, platform dialogs). The window may come and go (Graphics,
 * EndGraphics): ask each time, do not keep the value.
 */

#define BLTZ_WINDOW "bltz.window"

typedef struct bltz_window_v1 {
  uint32_t size;

  /* The native window, or NULL while the program has none:

       system     window                        display
       "win32"    HWND                          HINSTANCE
       "x11"      Window number, cast to void*  Display *
       "wayland"  struct wl_surface *           struct wl_display *

     `system` and `display` may be NULL. Without a window they receive ""
     and NULL. Other systems may follow (macOS: "cocoa"); a plugin that does
     not know the name treats it like no window. */
  void *(*native)(const char **system, void **display);
} bltz_window_v1;

#ifdef __cplusplus
}
#endif

#endif /* BLTZNXT_PLUGIN_H */
