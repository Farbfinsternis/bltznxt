// bltzsteam - the Steam test of the plugin system (PLUGINS.md, PL5; ABI 1 since PL7).
//
// A real plugin against a real service: Steamworks SDK, tested with Valve's
// test app 480 ("Spacewar"). It checks the parts a design fails on at the
// desk: starting a service that may not be there, callbacks every frame, the
// overlay, setting an achievement and shipping a foreign library.
//
// Written in C++ on purpose: bltznxt_plugin.h is plain C, the plugin uses the
// C++ interfaces of Steamworks behind it. Build with build_plugin.sh.
//
// Blitz has no callbacks, so Steam's callbacks become events:
//   SteamNextEvent%()  1 overlay shown/hidden  (SteamEventValue: 1/0)
//                      2 stats received        (SteamEventValue: EResult, 1 = OK;
//                                               not for the own stats: Steam has
//                                               them before the game starts)
//                      3 stats stored          (SteamEventValue: EResult)
//                      4 achievement stored    (SteamEventText: its name)
//
// Without Steam every command returns 0 or "" and the program goes on
// (rule 6 in PLUGINS.md); SteamInitError$() says why.

#include "bltznxt_plugin.h"

#include "steam/steam_api.h"

#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <deque>
#include <string>

#ifdef _WIN32
#include <windows.h>
#endif

namespace {

const bltz_core_v1 *core;

bool        ok;          // SteamAPI is up
bool        triedInit;
std::string initError = "SteamInit was not called";
HSteamPipe  pipe;

struct Event { int type; int value; std::string text; };
std::deque<Event> events;
Event current{0, 0, ""};

void setAppId(int appid) {
  if (appid <= 0) return;
  char num[16];
  std::snprintf(num, sizeof num, "%d", appid);
#ifdef _WIN32
  // Both: the process block (GetEnvironmentVariable) and this CRT's copy.
  SetEnvironmentVariableA("SteamAppId", num);
  SetEnvironmentVariableA("SteamGameId", num);
  _putenv_s("SteamAppId", num);
  _putenv_s("SteamGameId", num);
#else
  setenv("SteamAppId", num, 1);
  setenv("SteamGameId", num, 1);
#endif
}

// Kinds of events; the program gets them as the constants SteamEvent... (PL6)
enum { kOverlay = 1, kStats = 2, kStored = 3, kAchievement = 4 };

void pushEvent(int type, int value, const char *text = "") {
  if (events.size() < 256) events.push_back({type, value, text});
}

// ---- hooks ----

void onFrame() {
  if (!ok) return;
  SteamAPI_ManualDispatch_RunFrame(pipe);
  CallbackMsg_t msg;
  while (SteamAPI_ManualDispatch_GetNextCallback(pipe, &msg)) {
    switch (msg.m_iCallback) {
      case GameOverlayActivated_t::k_iCallback: {
        auto *e = reinterpret_cast<GameOverlayActivated_t *>(msg.m_pubParam);
        pushEvent(kOverlay, e->m_bActive ? 1 : 0);
        break;
      }
      case UserStatsReceived_t::k_iCallback: {
        auto *e = reinterpret_cast<UserStatsReceived_t *>(msg.m_pubParam);
        pushEvent(kStats, (int)e->m_eResult);
        break;
      }
      case UserStatsStored_t::k_iCallback: {
        auto *e = reinterpret_cast<UserStatsStored_t *>(msg.m_pubParam);
        pushEvent(kStored, (int)e->m_eResult);
        break;
      }
      case UserAchievementStored_t::k_iCallback: {
        auto *e = reinterpret_cast<UserAchievementStored_t *>(msg.m_pubParam);
        char name[k_cchStatNameMax + 1];
        std::memcpy(name, e->m_rgchAchievementName, k_cchStatNameMax);
        name[k_cchStatNameMax] = 0;
        pushEvent(kAchievement, 0, name);
        break;
      }
      default:
        break;   // call results are not used by this plugin
    }
    SteamAPI_ManualDispatch_FreeLastCallback(pipe);
  }
}

void onUnload() {
  if (ok) {
    SteamAPI_Shutdown();
    ok = false;
  }
}

// ---- commands ----

// SteamInit%(appid%=0) - 1 if Steam is ready. appid > 0 replaces steam_appid.txt.
void cmdInit(bltz_call *c) {
  if (!ok && !triedInit) {
    triedInit = true;
    setAppId(core->arg_int(c, 0));
    SteamErrMsg err{};
    if (SteamAPI_InitEx(&err) == k_ESteamAPIInitResult_OK) {
      ok = true;
      initError.clear();
      SteamAPI_ManualDispatch_Init();   // after SteamAPI_Init, says the SDK
      pipe = SteamAPI_GetHSteamPipe();
    } else {
      initError = err[0] ? err : "Steam could not be started";
    }
  }
  core->return_int(c, ok ? 1 : 0);
}

// SteamInitError$() - "" when Steam runs
void cmdInitError(bltz_call *c) { core->return_string(c, initError.c_str(), -1); }

// SteamRunning%()
void cmdRunning(bltz_call *c) { core->return_int(c, ok ? 1 : 0); }

// SteamAppID%()
void cmdAppId(bltz_call *c) {
  core->return_int(c, ok ? (int)SteamUtils()->GetAppID() : 0);
}

// SteamUserName$() - the persona name (UTF-8 from Steam)
void cmdUserName(bltz_call *c) {
  core->return_string(c, ok ? SteamFriends()->GetPersonaName() : "", -1);
}

// SteamLanguage$() - language of the game, "english", "german" ...
void cmdLanguage(bltz_call *c) {
  core->return_string(c, ok ? SteamApps()->GetCurrentGameLanguage() : "", -1);
}

// SteamOverlayEnabled%() - 1 once the overlay has hooked the program's window
void cmdOverlayEnabled(bltz_call *c) {
  core->return_int(c, ok && SteamUtils()->IsOverlayEnabled() ? 1 : 0);
}

// SteamOverlay(dialog$="") - "", "friends", "achievements", "settings" ...
void cmdOverlay(bltz_call *c) {
  if (!ok) return;
  const char *d = core->arg_string(c, 0, nullptr);
  SteamFriends()->ActivateGameOverlay(d[0] ? d : "friends");
}

// SteamAchievementCount%()
void cmdAchCount(bltz_call *c) {
  core->return_int(c, ok ? (int)SteamUserStats()->GetNumAchievements() : 0);
}

// SteamAchievementName$(index%)
void cmdAchName(bltz_call *c) {
  const char *n = ok ? SteamUserStats()->GetAchievementName((uint32)core->arg_int(c, 0)) : nullptr;
  core->return_string(c, n ? n : "", -1);
}

// SteamAchievement%(name$) - 1 unlocked, 0 locked, -1 unknown name or no Steam
void cmdAch(bltz_call *c) {
  bool got = false;
  if (ok && SteamUserStats()->GetAchievement(core->arg_string(c, 0, nullptr), &got))
    core->return_int(c, got ? 1 : 0);
  else
    core->return_int(c, -1);
}

// SteamSetAchievement%(name$) - 1 if accepted; SteamStoreStats() sends it
void cmdSetAch(bltz_call *c) {
  core->return_int(c, ok && SteamUserStats()->SetAchievement(core->arg_string(c, 0, nullptr)) ? 1 : 0);
}

// SteamClearAchievement%(name$) - for tests only
void cmdClearAch(bltz_call *c) {
  core->return_int(c, ok && SteamUserStats()->ClearAchievement(core->arg_string(c, 0, nullptr)) ? 1 : 0);
}

// SteamStoreStats%() - 1 if sent; event 3 follows
void cmdStore(bltz_call *c) {
  core->return_int(c, ok && SteamUserStats()->StoreStats() ? 1 : 0);
}

// SteamNextEvent%() - type of the next event, 0 when there is none
void cmdNextEvent(bltz_call *c) {
  if (events.empty()) {
    current = {0, 0, ""};
  } else {
    current = events.front();
    events.pop_front();
  }
  core->return_int(c, current.type);
}

// SteamEventValue%()
void cmdEventValue(bltz_call *c) { core->return_int(c, current.value); }

// SteamEventText$()
void cmdEventText(bltz_call *c) { core->return_string(c, current.text.c_str(), -1); }

// SteamShutdown() - optional, the plugin also shuts Steam down at the end
void cmdShutdown(bltz_call *) { onUnload(); }

#define CMD(n, r, p, h, f) { sizeof(bltz_command), n, r, p, h, f }

const bltz_command commands[] = {
  CMD("SteamInit",             "%", "appid%=0",     "Starts Steam, 1 if it runs; appid > 0 replaces steam_appid.txt", cmdInit),
  CMD("SteamInitError",        "$", "",             "Why Steam did not start, \"\" when it runs", cmdInitError),
  CMD("SteamRunning",          "%", "",             "1 while Steam runs",                         cmdRunning),
  CMD("SteamAppID",            "%", "",             "The app ID of the game",                     cmdAppId),
  CMD("SteamUserName",         "$", "",             "The player's persona name",                  cmdUserName),
  CMD("SteamLanguage",         "$", "",             "Language of the game: \"english\", \"german\" ...", cmdLanguage),
  CMD("SteamOverlayEnabled",   "%", "",             "1 once the overlay has hooked the window",   cmdOverlayEnabled),
  CMD("SteamOverlay",          "",  "dialog$=\"\"", "Opens the overlay: \"friends\", \"achievements\" ...", cmdOverlay),
  CMD("SteamAchievementCount", "%", "",             "Number of achievements",                     cmdAchCount),
  CMD("SteamAchievementName",  "$", "index%",       "API name of an achievement, from 0",         cmdAchName),
  CMD("SteamAchievement",      "%", "name$",        "1 unlocked, 0 locked, -1 unknown",           cmdAch),
  CMD("SteamSetAchievement",   "%", "name$",        "Unlocks an achievement; SteamStoreStats sends it", cmdSetAch),
  CMD("SteamClearAchievement", "%", "name$",        "Locks an achievement again (for tests)",     cmdClearAch),
  CMD("SteamStoreStats",       "%", "",             "Sends stats and achievements to Steam",      cmdStore),
  CMD("SteamNextEvent",        "%", "",             "Kind of the next event (SteamEvent...), 0 if none", cmdNextEvent),
  CMD("SteamEventValue",       "%", "",             "Value of the current event",                 cmdEventValue),
  CMD("SteamEventText",        "$", "",             "Text of the current event",                  cmdEventText),
  CMD("SteamShutdown",         "",  "",             "Shuts Steam down (also done at the end)",    cmdShutdown),
};

const bltz_hooks hooks = { sizeof(bltz_hooks), nullptr, onFrame, onUnload };

// The Steam library goes next to the program; it must lie next to the plugin.
#ifdef _WIN32
const char *const shipFiles[] = { "steam_api64.dll", nullptr };
#elif defined(__APPLE__)
const char *const shipFiles[] = { "libsteam_api.dylib", nullptr };
#else
const char *const shipFiles[] = { "libsteam_api.so", nullptr };
#endif

// What SteamNextEvent() returns, as constants for the program (PL6)
#define KINT(n, v) { sizeof(bltz_constant), n, "%", v, 0.0f, nullptr }
const bltz_constant constants[] = {
  KINT("SteamEventOverlay",     kOverlay),       // value: 1 opened, 0 closed
  KINT("SteamEventStats",       kStats),         // value: EResult
  KINT("SteamEventStored",      kStored),        // value: EResult
  KINT("SteamEventAchievement", kAchievement),   // text: name of the achievement
};

const bltz_plugin plugin = {
  sizeof(bltz_plugin),
  BLTZ_PLUGIN_ABI,
  "bltzsteam",
  "0.3.0",
  "Steam",
  sizeof(bltz_command),
  sizeof(commands) / sizeof(commands[0]),
  commands,
  &hooks,
  shipFiles,
  sizeof(bltz_constant),
  sizeof(constants) / sizeof(constants[0]),
  constants,
};

}  // namespace

BLTZ_PLUGIN_ENTRY {
  core = static_cast<const bltz_core_v1 *>(host->get_interface(BLTZ_CORE, 1));
  if (!core) return nullptr;
  return &plugin;
}
