/*
 * bltztest - the test plugin of the BLTZNXT test suite (PLUGINS.md, PL1).
 *
 * Plain C on purpose: it proves that a plugin needs nothing but
 * bltznxt_plugin.h and a C compiler. Variants for the error cases are built
 * from this file with -D switches (see run_plugin_tests.sh):
 *
 *   PLUGIN_NAME="..."  name the plugin reports (default "bltztest")
 *   BAD_PREFIX         one command without the prefix
 *   ABI_FUTURE         claims a plugin ABI this host does not have
 *   ABI_PREVIEW        claims the preview ABI 0, refused since ABI 1 (PL7)
 *   REFUSE             bltz_plugin_entry returns NULL
 *   BUILTIN_CLASH      prefix "Texture" and one command "TextureWidth",
 *                      which is also a built-in command
 *   BAD_CONST_PREFIX   one constant without the prefix
 *   OLD_LAYOUT         a description that ends before the constants (a
 *                      shorter struct, rule 3; PL6)
 *   NEEDS_DEP          depends on the library bltzdep (dependency checks, PL6)
 *   MARKER             appends a line to the file named by BLTZ_MARKER as
 *                      soon as the library is loaded: proves that compiling,
 *                      +k and -plugin-list run no plugin code (PL8)
 */

#include "bltznxt_plugin.h"

#include <stddef.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#ifndef PLUGIN_NAME
#define PLUGIN_NAME "bltztest"
#endif

#ifdef MARKER
/* Runs when the library is loaded, before any entry point */
__attribute__((constructor)) static void marker_loaded(void) {
  const char *path = getenv("BLTZ_MARKER");
  FILE *f = path ? fopen(path, "a") : NULL;
  if (f) { fputs("loaded\n", f); fclose(f); }
}
#endif

static const bltz_host    *g_host;
static const bltz_core_v1   *core;
static const bltz_bank_v1   *bank;
static const bltz_handle_v1 *handle;
static const bltz_window_v1 *window;
static int                 loads;

/* TestPlugAdd%(a%,b%) */
static void cmd_add(bltz_call *c) {
  core->return_int(c, core->arg_int(c, 0) + core->arg_int(c, 1));
}

/* TestPlugMul#(a#,b#=2) */
static void cmd_mul(bltz_call *c) {
  core->return_float(c, core->arg_float(c, 0) * core->arg_float(c, 1));
}

/* TestPlugSum%(a%,b%?,c%=10) */
static void cmd_sum(bltz_call *c) {
  core->return_int(c, core->arg_int(c, 0) + core->arg_int(c, 1) + core->arg_int(c, 2));
}

/* TestPlugEcho$(s$="Grüße") - the default is UTF-8 in the source */
static void cmd_echo(bltz_call *c) {
  int32_t len = 0;
  const char *s = core->arg_string(c, 0, &len);
  core->return_string(c, s, len);
}

/* TestPlugCodepoints%(s$) - counts UTF-8 code points: "Grüße" is 5, not 7 */
static void cmd_codepoints(bltz_call *c) {
  const unsigned char *s = (const unsigned char *)core->arg_string(c, 0, NULL);
  int n = 0;
  for (; *s; ++s)
    if ((*s & 0xC0) != 0x80) ++n;
  core->return_int(c, n);
}

/* TestPlugBytes%(s$) - length in bytes as the plugin sees it */
static void cmd_bytes(bltz_call *c) {
  int32_t len = 0;
  core->arg_string(c, 0, &len);
  core->return_int(c, len);
}

/* TestPlugEuro$() - returns U+20AC; in Windows-1252 that is byte 0x80 */
static void cmd_euro(bltz_call *c) {
  core->return_string(c, "\xE2\x82\xAC", -1);
}

/* TestPlugFail(msg$) - runtime error */
static void cmd_fail(bltz_call *c) {
  core->error(c, core->arg_string(c, 0, NULL));
  core->error(c, "second message must be ignored");
}

/* TestPlugLog(msg$) */
static void cmd_log(bltz_call *c) {
  core->log(core->arg_string(c, 0, NULL));
}

/* TestPlugLoads%() - how often hooks->load ran */
#ifdef NEEDS_DEP
int bltzdep_zero(void);   /* in the library bltzdep */
#endif

static void cmd_loads(bltz_call *c) {
#ifdef NEEDS_DEP
  core->return_int(c, loads + bltzdep_zero());
#else
  core->return_int(c, loads);
#endif
}

/* TestPlugPlatform$() */
static void cmd_platform(bltz_call *c) {
  core->return_string(c, core->platform(), -1);
}

/* TestPlugUnknown%() - asks for an interface that does not exist */
static void cmd_unknown(bltz_call *c) {
  core->return_int(c, g_host->get_interface("bltz.does_not_exist", 1) == NULL ? 1 : 0);
}

/* ---- Banks (bltz.bank) ---- */

/* TestPlugBankSum%(bank%) - sum of all bytes */
static void cmd_bank_sum(bltz_call *c) {
  int32_t size = 0, i, sum = 0;
  const uint8_t *p = bank->access(c, core->arg_int(c, 0), &size);
  if (!p) return;   /* the host reports "Bank does not exist" */
  for (i = 0; i < size; ++i) sum += p[i];
  core->return_int(c, sum);
}

/* TestPlugBankFill(bank%,value%) */
static void cmd_bank_fill(bltz_call *c) {
  int32_t size = 0;
  uint8_t *p = bank->access(c, core->arg_int(c, 0), &size);
  if (p) memset(p, core->arg_int(c, 1) & 0xFF, (size_t)size);
}

/* TestPlugBankMake%(size%) - new bank holding 1, 2, 3 ... */
static void cmd_bank_make(bltz_call *c) {
  int32_t size = core->arg_int(c, 0), i, got = 0;
  int32_t h = bank->create(c, size);
  uint8_t *p = bank->access(c, h, &got);
  if (!p) return;
  for (i = 0; i < got; ++i) p[i] = (uint8_t)(i + 1);
  core->return_int(c, h);
}

/* ---- Own objects (bltz.handle) ---- */

static int live;   /* objects not yet freed */

static int *new_int(int value) {
  int *o = (int *)malloc(sizeof(int));
  if (o) { *o = value; ++live; }
  return o;
}
static void free_int(void *o) {
  if (o) { free(o); --live; }
}

/* TestPlugObjNew%(value%) */
static void cmd_obj_new(bltz_call *c) {
  core->return_int(c, handle->create(c, "TestObj", new_int(core->arg_int(c, 0))));
}

/* TestPlugObjGet%(obj%) */
static void cmd_obj_get(bltz_call *c) {
  int *o = (int *)handle->get(c, "TestObj", core->arg_int(c, 0));
  if (o) core->return_int(c, *o);
}

/* TestPlugObjFree(obj%) */
static void cmd_obj_free(bltz_call *c) {
  free_int(handle->release(c, "TestObj", core->arg_int(c, 0)));
}

/* TestPlugObjValid%(obj%) - 1 if the handle is a live TestObj, no error */
static void cmd_obj_valid(bltz_call *c) {
  core->return_int(c, handle->find("TestObj", core->arg_int(c, 0)) != NULL);
}

/* TestPlugOtherNew%() - an object of another kind */
static void cmd_other_new(bltz_call *c) {
  core->return_int(c, handle->create(c, "TestOther", new_int(0)));
}

/* TestPlugObjLive%() */
static void cmd_obj_live(bltz_call *c) {
  core->return_int(c, live);
}

/* ---- Hooks and window (PL4) ---- */

static int frames;

/* TestPlugFrames%() - how often hooks->frame ran */
static void cmd_frames(bltz_call *c) {
  core->return_int(c, frames);
}

/* TestPlugWindow$() - "" without a window, else the system ("win32" ...),
   with "-nodisplay" appended when the display is missing (PL7) */
static void cmd_window(bltz_call *c) {
  const char *sys = NULL;
  void *disp = NULL;
  char buf[64];
  void *w = window->native(&sys, &disp);
  if (!w) { core->return_string(c, disp ? "-display" : "", -1); return; }
  snprintf(buf, sizeof buf, "%s%s", sys, disp ? "" : "-nodisplay");
  core->return_string(c, buf, -1);
}

static void on_load(void) { ++loads; }
static void on_frame(void) { ++frames; }

static void on_unload(void) {
  printf("bltztest: unload\n");
  fflush(stdout);
}

#define CMD(n, r, p, h, f) { sizeof(bltz_command), n, r, p, h, f }

#ifdef BUILTIN_CLASH
#define PREFIX "Texture"
static const bltz_command commands[] = {
  CMD("TextureWidth",       "%", "t%",             "TextureWidth(t%)",              cmd_loads),
};
#else
#define PREFIX "TestPlug"
static const bltz_command commands[] = {
  CMD("TestPlugAdd",        "%", "a%,b%",          "TestPlugAdd(a%,b%)",            cmd_add),
  CMD("TestPlugMul",        "#", "a#,b#=2",        "TestPlugMul(a#[,b#])",          cmd_mul),
  CMD("TestPlugSum",        "%", "a%,b%?,c%=10",   "TestPlugSum(a%[,b%[,c%]])",     cmd_sum),
  CMD("TestPlugEcho",       "$", "s$=\"Gr\xC3\xBC\xC3\x9F" "e\"", "TestPlugEcho([s$])", cmd_echo),
  CMD("TestPlugCodepoints", "%", "s$",             "TestPlugCodepoints(s$)",        cmd_codepoints),
  CMD("TestPlugBytes",      "%", "s$",             "TestPlugBytes(s$)",             cmd_bytes),
  CMD("TestPlugEuro",       "$", "",               "TestPlugEuro()",                cmd_euro),
  CMD("TestPlugFail",       "",  "msg$",           "TestPlugFail(msg$)",            cmd_fail),
  CMD("TestPlugLog",        "",  "msg$",           "TestPlugLog(msg$)",             cmd_log),
  CMD("TestPlugLoads",      "%", "",               "TestPlugLoads()",               cmd_loads),
  CMD("TestPlugPlatform",   "$", "",               "TestPlugPlatform()",            cmd_platform),
  CMD("TestPlugUnknown",    "%", "",               "TestPlugUnknown()",             cmd_unknown),
  CMD("TestPlugBankSum",    "%", "bank%",          "TestPlugBankSum(bank%)",        cmd_bank_sum),
  CMD("TestPlugBankFill",   "",  "bank%,value%",   "TestPlugBankFill(bank%,value%)", cmd_bank_fill),
  CMD("TestPlugBankMake",   "%", "size%",          "TestPlugBankMake(size%)",       cmd_bank_make),
  CMD("TestPlugObjNew",     "%", "value%",         "TestPlugObjNew(value%)",        cmd_obj_new),
  CMD("TestPlugObjGet",     "%", "obj%",           "TestPlugObjGet(obj%)",          cmd_obj_get),
  CMD("TestPlugObjFree",    "",  "obj%",           "TestPlugObjFree(obj%)",         cmd_obj_free),
  CMD("TestPlugObjValid",   "%", "obj%",           "TestPlugObjValid(obj%)",        cmd_obj_valid),
  CMD("TestPlugOtherNew",   "%", "",               "TestPlugOtherNew()",            cmd_other_new),
  CMD("TestPlugObjLive",    "%", "",               "TestPlugObjLive()",             cmd_obj_live),
  CMD("TestPlugFrames",     "%", "",               "TestPlugFrames()",              cmd_frames),
  CMD("TestPlugWindow",     "$", "",               "TestPlugWindow()",              cmd_window),
#ifdef BAD_PREFIX
  CMD("OtherName",          "",  "",               "OtherName()",                   cmd_log),
#endif
};
#endif

/* Constants (PL6): every type, negative values, INT_MIN, UTF-8 */
#define KINT(n, v)  { sizeof(bltz_constant), n, "%", v, 0.0f, NULL }
#define KFLT(n, v)  { sizeof(bltz_constant), n, "#", 0, v, NULL }
#define KSTR(n, v)  { sizeof(bltz_constant), n, "$", 0, 0.0f, v }
#ifdef BUILTIN_CLASH
static const bltz_constant constants[] = { KINT("TextureAnswer", 1) };
#else
static const bltz_constant constants[] = {
  KINT("TestPlugAnswer",   42),
  KINT("TestPlugNegative", -7),
  KINT("TestPlugMinimum",  (-2147483647 - 1)),
  KFLT("TestPlugHalf",     0.5f),
  KFLT("TestPlugNegHalf",  -1.25f),
  KSTR("TestPlugGreeting", "Gr\xC3\xBC\xC3\x9F" "e \xE2\x82\xAC"),
  KSTR("TestPlugWide",     "\xE2\x82\xAC\xE6\x97\xA5"),   /* Euro, then a CJK sign (no 1252) */
#ifdef BAD_CONST_PREFIX
  KINT("OtherConstant",    1),
#endif
};
#endif

static const bltz_hooks hooks = { sizeof(bltz_hooks), on_load, on_frame, on_unload };

/* blitzcc copies these next to the program (PL4) */
#ifdef SHIP_SDL
/* not allowed: BLTZNXT puts its own SDL next to the program (PL9) */
static const char *const ship_files[] = { "bltztest.txt", "SDL3.dll", NULL };
#else
static const char *const ship_files[] = { "bltztest.txt", NULL };
#endif

static const bltz_plugin plugin = {
#ifdef OLD_LAYOUT
  offsetof(bltz_plugin, constant_size),
#else
  sizeof(bltz_plugin),
#endif
#ifdef ABI_FUTURE
  99,
#elif defined(ABI_PREVIEW)
  0,
#else
  BLTZ_PLUGIN_ABI,
#endif
  PLUGIN_NAME,
  "0.1.0",
  PREFIX,
  sizeof(bltz_command),
  sizeof(commands) / sizeof(commands[0]),
  commands,
  &hooks,
  ship_files,
  sizeof(bltz_constant),
  sizeof(constants) / sizeof(constants[0]),
  constants,
};

BLTZ_PLUGIN_ENTRY {
#ifdef REFUSE
  (void)host;
  (void)plugin;
  return NULL;
#else
  g_host = host;
  core   = (const bltz_core_v1 *)host->get_interface(BLTZ_CORE, 1);
  bank   = (const bltz_bank_v1 *)host->get_interface(BLTZ_BANK, 1);
  handle = (const bltz_handle_v1 *)host->get_interface(BLTZ_HANDLE, 1);
  window = (const bltz_window_v1 *)host->get_interface(BLTZ_WINDOW, 1);
  if (!core || !bank || !handle || !window) return NULL;
  return &plugin;
#endif
}
