// Pruefstand des Plugin-Laders (PLUGINS.md, PL1).
//
// Ruft Plugin-Befehle so auf, wie es spaeter der vom Compiler erzeugte Code
// tut (PL2): Befehle anmelden, bb_plugin_start_(), bb_plugin_call_*_().
// Der erste Programmparameter waehlt den Fall; run_plugin_tests.sh
// vergleicht stdout und stderr mit den Erwartungen in cases/.

#include "bb_plugin.h"

#include <iostream>
#include <string>

// bb_system.h kuendigt das HWND des Programmfensters an (bb_sdl.h); der
// Pruefstand hat kein Fenster.
inline void *bb_window_hwnd_() { return nullptr; }
inline void *bb_window_native_(const char **system, void **display) {
  *system = "";
  *display = nullptr;
  return nullptr;
}

static void line(const bbString &s) { std::cout << s << std::endl; }

int main(int argc, char **argv) {
  const std::string mode = argc > 1 ? argv[1] : "basic";

  if (mode == "basic") {
    int add   = bb_plugin_slot_("bltztest", "TestPlugAdd", "%", "a%,b%");
    int mul   = bb_plugin_slot_("bltztest", "TestPlugMul", "#", "a#,b#=2");
    int sum   = bb_plugin_slot_("bltztest", "TestPlugSum", "%", "a%,b%?,c%=10");
    int echo  = bb_plugin_slot_("bltztest", "TestPlugEcho", "$", "s$=\"Gr\xC3\xBC\xC3\x9F" "e\"");
    int cps   = bb_plugin_slot_("bltztest", "TestPlugCodepoints", "%", "s$");
    int bytes = bb_plugin_slot_("bltztest", "TestPlugBytes", "%", "s$");
    int euro  = bb_plugin_slot_("bltztest", "TestPlugEuro", "$", "");
    int log   = bb_plugin_slot_("bltztest", "TestPlugLog", "", "msg$");
    int loads = bb_plugin_slot_("bltztest", "TestPlugLoads", "%", "");
    int unk   = bb_plugin_slot_("bltztest", "TestPlugUnknown", "%", "");
    bb_plugin_start_();

    // Strings im Programm sind Windows-1252: "\xFC" = ü, "\xDF" = ß
    const bbString gruesse = "Gr\xFC\xDF" "e";

    line("add " + bb_Str(bb_plugin_call_int_(add, 2, 40)));
    line("add float args " + bb_Str(bb_plugin_call_int_(add, 1.5f, 2.5f)));   // 2 + 2
    line("add string args " + bb_Str(bb_plugin_call_int_(add, bbString("7"), bbString("8"))));
    line("mul " + bb_Str(bb_plugin_call_float_(mul, 1.5f, 3)));
    line("mul default " + bb_Str(bb_plugin_call_float_(mul, 4)));
    line("sum 1 " + bb_Str(bb_plugin_call_int_(sum, 1)));
    line("sum 2 " + bb_Str(bb_plugin_call_int_(sum, 1, 2)));
    line("sum 3 " + bb_Str(bb_plugin_call_int_(sum, 1, 2, 3)));
    line("echo roundtrip " + bb_Str(bb_plugin_call_str_(echo, gruesse) == gruesse ? 1 : 0));
    line("echo default " + bb_Str(bb_plugin_call_str_(echo) == gruesse ? 1 : 0));
    line("echo number " + bb_plugin_call_str_(echo, 42));
    line("codepoints " + bb_Str(bb_plugin_call_int_(cps, gruesse)));
    line("bytes " + bb_Str(bb_plugin_call_int_(bytes, gruesse)));
    const bbString e = bb_plugin_call_str_(euro);
    line("euro " + bb_Str((int)e.size()) + " " + bb_Str((int)(unsigned char)(e.empty() ? 0 : e[0])));
    line("loads " + bb_Str(bb_plugin_call_int_(loads)));
    line("unknown interface " + bb_Str(bb_plugin_call_int_(unk)));
    bb_plugin_call_void_(log, bbString("log ok"));
    line("end");
    return 0;
  }

  if (mode == "fail") {
    int fail = bb_plugin_slot_("bltztest", "TestPlugFail", "", "msg$");
    bb_plugin_start_();
    line("before");
    bb_plugin_call_void_(fail, bbString("Steam is not running"));
    line("after (must not appear)");
    return 0;
  }

  if (mode == "missing_plugin") {
    bb_plugin_slot_("bltzgone", "GoneCmd", "", "");
    bb_plugin_start_();
    return 0;
  }

  if (mode == "missing_command") {
    bb_plugin_slot_("bltztest", "TestPlugGone", "", "");
    bb_plugin_start_();
    return 0;
  }

  if (mode == "changed_command") {
    bb_plugin_slot_("bltztest", "TestPlugAdd", "%", "a%");
    bb_plugin_start_();
    return 0;
  }

  // Kaputte Plugins: Name des Plugins im zweiten Parameter
  if (mode == "bad" && argc > 2) {
    bb_plugin_slot_(argv[2], "TestPlugAdd", "%", "a%,b%");
    bb_plugin_start_();
    return 0;
  }

  std::cerr << "unknown mode " << mode << "\n";
  return 2;
}
