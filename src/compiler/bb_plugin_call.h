#ifndef BLITZNEXT_BB_PLUGIN_CALL_H
#define BLITZNEXT_BB_PLUGIN_CALL_H

// Plugin-Aufrufe aus dem Programm (PLUGINS.md). Laden, Pruefen und Rufen
// stehen in bb_plugin.h, das zur fertigen Laufzeit gehoert (SPEED.md); hier
// nur, was der erzeugte Code braucht: der Aufrufrahmen und die Templates, die
// die Argumente einsammeln. Mit -monolithic holt diese Datei am Ende
// bb_plugin.h ganz ins Programm.

#include <cstddef>
#include <cstdint>
#include <string>
#include <utility>
#include "bb_string.h"

namespace bltzplug { struct Command; }

// Der Aufrufrahmen. Fuer das Plugin undurchsichtig (bltz_call), deshalb hier
// frei aenderbar, ohne die ABI zu beruehren.
struct bltz_call {
  struct Val {
    char        type;
    int32_t     i;
    float       f;
    std::string s;   // UTF-8
  };
  const bltzplug::Command *cmd = nullptr;
  Val       args[16];
  int       argc = 0;
  char      retType = 0;
  int32_t   retInt = 0;
  float     retFloat = 0.0f;
  std::string retStr;     // UTF-8
  bool      failed = false;
  std::string errMsg;     // UTF-8
};

// Die Version des Programms fuer version() von bltz.core; das erzeugte main()
// setzt sie vor bb_plugin_start_().
inline const char *bb_version_ = "";

int  bb_plugin_slot_(const char *plugin, const char *name, const char *ret, const char *params);
void bb_plugin_start_();
void bb_plugin_begin_(int slot, bltz_call &c, size_t given);   // binden, Anzahl pruefen
char bb_plugin_ptype_(const bltz_call &c, size_t i);           // deklarierter Typ von Argument i
void bb_plugin_put_(bltz_call::Val &v, char type, int x);
void bb_plugin_put_(bltz_call::Val &v, char type, double x);
void bb_plugin_put_(bltz_call::Val &v, char type, float x);
void bb_plugin_put_(bltz_call::Val &v, char type, const bbString &x);
void bb_plugin_put_(bltz_call::Val &v, char type, const char *x);
void bb_plugin_finish_(bltz_call &c, size_t given);            // Vorgaben, Aufruf, Fehler
bbString bb_plugin_ret_str_(const bltz_call &c);               // Ergebnis nach Windows-1252

template <class... A>
inline void bb_plugin_invoke_(int slot, bltz_call &c, A &&...a) {
  bb_plugin_begin_(slot, c, sizeof...(A));
  size_t i = 0;
  ((bb_plugin_put_(c.args[i], bb_plugin_ptype_(c, i), std::forward<A>(a)), ++i), ...);
  bb_plugin_finish_(c, sizeof...(A));
}

template <class... A>
inline void bb_plugin_call_void_(int slot, A &&...a) {
  bltz_call c;
  bb_plugin_invoke_(slot, c, std::forward<A>(a)...);
}
template <class... A>
inline int bb_plugin_call_int_(int slot, A &&...a) {
  bltz_call c;
  bb_plugin_invoke_(slot, c, std::forward<A>(a)...);
  return c.retInt;
}
template <class... A>
inline float bb_plugin_call_float_(int slot, A &&...a) {
  bltz_call c;
  bb_plugin_invoke_(slot, c, std::forward<A>(a)...);
  return c.retFloat;
}
template <class... A>
inline bbString bb_plugin_call_str_(int slot, A &&...a) {
  bltz_call c;
  bb_plugin_invoke_(slot, c, std::forward<A>(a)...);
  return bb_plugin_ret_str_(c);
}

#ifndef BB_PREBUILT_RUNTIME
#include "bb_plugin.h"
#endif

#endif // BLITZNEXT_BB_PLUGIN_CALL_H
