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
 *   REFUSE             bltz_plugin_entry returns NULL
 *   BUILTIN_CLASH      prefix "Texture" and one command "TextureWidth",
 *                      which is also a built-in command
 */

#include "bltznxt_plugin.h"

#include <stdio.h>
#include <string.h>

#ifndef PLUGIN_NAME
#define PLUGIN_NAME "bltztest"
#endif

static const bltz_host    *g_host;
static const bltz_core_v1 *core;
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
static void cmd_loads(bltz_call *c) {
  core->return_int(c, loads);
}

/* TestPlugPlatform$() */
static void cmd_platform(bltz_call *c) {
  core->return_string(c, core->platform(), -1);
}

/* TestPlugUnknown%() - asks for an interface that does not exist */
static void cmd_unknown(bltz_call *c) {
  core->return_int(c, g_host->get_interface("bltz.does_not_exist", 1) == NULL ? 1 : 0);
}

static void on_load(void) { ++loads; }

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
#ifdef BAD_PREFIX
  CMD("OtherName",          "",  "",               "OtherName()",                   cmd_log),
#endif
};
#endif

static const bltz_hooks hooks = { sizeof(bltz_hooks), on_load, NULL, on_unload };

static const bltz_plugin plugin = {
  sizeof(bltz_plugin),
#ifdef ABI_FUTURE
  99,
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
  NULL,
};

BLTZ_PLUGIN_ENTRY {
#ifdef REFUSE
  (void)host;
  (void)plugin;
  return NULL;
#else
  g_host = host;
  core = (const bltz_core_v1 *)host->get_interface(BLTZ_CORE, 1);
  if (!core) return NULL;
  return &plugin;
#endif
}
