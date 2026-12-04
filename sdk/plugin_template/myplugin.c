/*
 * myplugin - a template for a BLTZNXT plugin. Copy this folder, rename the
 * plugin (file names, PLUGIN_NAME, PREFIX and every command) and build it with
 * build.bat (Windows) or build.sh (Linux). See PLUGIN_AUTHORS.md.
 *
 * Plain C99. C++, Rust, Zig, Pascal ... work as well: the interface is plain C.
 *
 * This template is under the zlib license like bltznxt_plugin.h: use it for
 * anything, also closed-source and commercial plugins.
 */

#include "bltznxt_plugin.h"

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

/* The folder, the library (myplugin.dll / myplugin.so) and this name must
   match. Every command and constant starts with the prefix. */
#define PLUGIN_NAME "myplugin"
#define PREFIX      "MyPlug"

/* Host services, fetched once in bltz_plugin_entry */
static const bltz_core_v1   *core;
static const bltz_handle_v1 *handle;

/* ---- Commands ------------------------------------------------------------ */
/* Every command has the same C signature. Read the arguments with core->arg_*
   (index from 0, defaults already filled in, already in the declared type)
   and set the result with core->return_*. */

/* MyPlugAdd%(a%, b%) */
static void cmd_add(bltz_call *c) {
  core->return_int(c, core->arg_int(c, 0) + core->arg_int(c, 1));
}

/* MyPlugGreet$([name$="World"]) - strings are UTF-8 at the boundary */
static void cmd_greet(bltz_call *c) {
  char buf[256];
  snprintf(buf, sizeof buf, "Hello, %s!", core->arg_string(c, 0, NULL));
  core->return_string(c, buf, -1);   /* the host copies it at once */
}

/* Objects of your own: the host hands out and checks the handle numbers, so a
   wrong handle in the program is a clean runtime error, not a crash. */
#define COUNTER "MyPlugCounter"   /* kind of object, appears in error messages */
typedef struct { int value; } counter;

/* MyPlugCounterNew%([start%]) */
static void cmd_counter_new(bltz_call *c) {
  counter *k = (counter *)malloc(sizeof *k);
  if (!k) { core->error(c, "MyPlugCounterNew: out of memory"); return; }
  k->value = core->arg_int(c, 0);
  core->return_int(c, handle->create(c, COUNTER, k));
}

/* MyPlugCounterNext%(counter%) */
static void cmd_counter_next(bltz_call *c) {
  counter *k = (counter *)handle->get(c, COUNTER, core->arg_int(c, 0));
  if (!k) return;                    /* the host reports "MyPlugCounter does not exist" */
  core->return_int(c, ++k->value);
}

/* MyPlugCounterFree counter% */
static void cmd_counter_free(bltz_call *c) {
  free(handle->release(c, COUNTER, core->arg_int(c, 0)));   /* free(NULL) is fine */
}

#define CMD(name, ret, params, help, fn) { sizeof(bltz_command), name, ret, params, help, fn }

static const bltz_command commands[] = {
  CMD("MyPlugAdd",         "%", "a%,b%",           "Adds two numbers",                      cmd_add),
  CMD("MyPlugGreet",       "$", "name$=\"World\"", "Returns a greeting",                    cmd_greet),
  CMD("MyPlugCounterNew",  "%", "start%?",         "Creates a counter, returns its handle", cmd_counter_new),
  CMD("MyPlugCounterNext", "%", "counter%",        "Counts up by one, returns the value",   cmd_counter_next),
  CMD("MyPlugCounterFree", "",  "counter%",        "Frees a counter",                       cmd_counter_free),
};

/* ---- Constants ----------------------------------------------------------- */
/* Usable in a program like built-in constants, no Const needed */

static const bltz_constant constants[] = {
  { sizeof(bltz_constant), "MyPlugAnswer", "%", 42, 0.0f, NULL },
  { sizeof(bltz_constant), "MyPlugTitle",  "$", 0,  0.0f, "My plugin" },
};

/* ---- Hooks (all optional) ------------------------------------------------ */
/* load: start a service that needs no settings from the program. A service
   that does (an app ID, a key) is better started by a command of its own,
   e.g. MyPlugStart(appid%), called by the program before it needs it.
   frame: pump a service's callbacks (called in Flip, Delay, WaitKey ...).
   unload: shut the service down; also runs after a runtime error. */

static void on_unload(void) {
  /* free whatever the plugin still holds */
}

static const bltz_hooks hooks = { sizeof(bltz_hooks), NULL, NULL, on_unload };

/* ---- Description --------------------------------------------------------- */

static const bltz_plugin plugin = {
  sizeof(bltz_plugin),
  BLTZ_PLUGIN_ABI,
  PLUGIN_NAME,
  "1.0.0",                           /* your version, for display only */
  PREFIX,
  sizeof(bltz_command),
  sizeof(commands) / sizeof(commands[0]),
  commands,
  &hooks,
  NULL,                              /* ship_files: other files that must sit next to the program */
  sizeof(bltz_constant),
  sizeof(constants) / sizeof(constants[0]),
  constants,
};

/* The only export. Describe yourself, start nothing here: the compiler and the
   IDE call it too (host->mode == BLTZ_DESCRIBE). */
BLTZ_PLUGIN_ENTRY {
  core   = (const bltz_core_v1 *)host->get_interface(BLTZ_CORE, 1);
  handle = (const bltz_handle_v1 *)host->get_interface(BLTZ_HANDLE, 1);
  if (!core || !handle) return NULL;   /* refuse on a host without them */
  return &plugin;
}
