// bltzsteam - Steam for BLTZNXT programs (concept: STEAM.md)
//
// The plugin is built on the user's computer with the Steamworks SDK the user
// downloaded from Valve (build.sh / build.bat); BLTZNXT ships only this file.
//
// Only the C interface of the SDK (steam_api_flat.h) is used, never the C++
// classes: GCC orders overloaded virtual functions differently from the
// Microsoft compiler Valve uses. Calls like GetStat then hit the wrong
// function without any compiler error, and calls with a CSteamID failed or
// crashed (STEAM.md, "Stand ST0").
//
// Rules for every command:
//   - Without Steam it returns 0 or "" and the program goes on;
//     SteamInitError$() says why.
//   - Steam IDs have 64 bits, a Blitz integer has 32: IDs are strings.
//   - Blitz has no callbacks, so Steam's callbacks become events
//     (SteamNextEvent, constants SteamEvent...).
//
// This file is under the zlib license, like BLTZNXT itself.

#include "bltznxt_plugin.h"

#include "steam/steam_api.h"
#include "steam/steam_api_flat.h"

#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <deque>
#include <filesystem>
#include <fstream>
#include <map>
#include <memory>
#include <string>
#include <vector>

#ifdef _WIN32
#include <windows.h>
#endif

namespace {

namespace fs = std::filesystem;

const bltz_core_v1 *core;
const bltz_bank_v1 *banks;

bool        ok;          // SteamAPI is up
bool        triedInit;
std::string initError = "SteamInit was not called";
HSteamPipe  steamPipe;

// Scores that came with an event; they belong to it, so two requests on the way
// at the same time do not mix
struct Score { uint64 user; int rank; int value; };
using Scores = std::vector<Score>;

struct Event { int type; int value; std::string text; std::shared_ptr<const Scores> scores; };
std::deque<Event> events;
Event current{};

// Kinds of events; the program gets them as the constants SteamEvent...
enum { kOverlay = 1, kStats = 2, kStored = 3, kAchievement = 4, kQuit = 5, kDlc = 6,
       kScores = 7, kScoreSent = 8, kKeyboard = 9 };

// ---- Steam's interfaces, nullptr without Steam ----

ISteamApps          *apps()    { return ok ? SteamAPI_SteamApps() : nullptr; }
ISteamFriends       *friends() { return ok ? SteamAPI_SteamFriends() : nullptr; }
ISteamRemoteStorage *cloud()   { return ok ? SteamAPI_SteamRemoteStorage() : nullptr; }
ISteamUser          *user()    { return ok ? SteamAPI_SteamUser() : nullptr; }
ISteamUserStats     *stats()   { return ok ? SteamAPI_SteamUserStats() : nullptr; }
ISteamUtils         *utils()   { return ok ? SteamAPI_SteamUtils() : nullptr; }

// ---- small helpers ----

const char *str(bltz_call *c, int i) { return core->arg_string(c, i, nullptr); }
void retBool(bltz_call *c, bool b) { core->return_int(c, b ? 1 : 0); }
void retText(bltz_call *c, const char *s) { core->return_string(c, s ? s : "", -1); }

int32_t clampInt(uint64 v) { return v > 0x7fffffffu ? 0x7fffffff : (int32_t)v; }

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

// BLTZNXT's IDE sets this variable when it runs a program (F5): the app ID of
// the project, 0 without one. -1: not started by the IDE.
int devAppId() {
  const char *s = std::getenv("BLTZNXT_STEAM_APPID");
  return s && *s ? std::atoi(s) : -1;
}

void pushEvent(int type, int value, const std::string &text = "", std::shared_ptr<const Scores> scores = {}) {
  if (events.size() < 256) events.push_back({type, value, text, std::move(scores)});
}

// ---- leaderboards: questions Steam answers later ----
//
// A program names a board by its name. Steam wants a handle, which it has to
// look up first, so a request is one or two questions. The handles are kept.

enum { kNoBoard = -1, kNoAnswer = -2 };   // values of kScores and kScoreSent

struct Request {
  bool submit;                // else download
  std::string board;
  int a, b, c;                // submit: score, force; download: mode, start, end
  bool finding;               // the board is being looked up
};
std::map<SteamAPICall_t, Request> waiting;
std::map<std::string, SteamLeaderboard_t> boards;

void failed(const Request &r, int why) { pushEvent(r.submit ? kScoreSent : kScores, why, r.board); }

// Asks the next question of a request; false if Steam does not take it
bool ask(Request r) {
  auto *s = stats();
  if (!s) return false;
  SteamAPICall_t call;
  const auto it = boards.find(r.board);
  r.finding = it == boards.end();
  if (r.finding)
    call = SteamAPI_ISteamUserStats_FindLeaderboard(s, r.board.c_str());
  else if (r.submit)
    call = SteamAPI_ISteamUserStats_UploadLeaderboardScore(
        s, it->second, r.b ? k_ELeaderboardUploadScoreMethodForceUpdate : k_ELeaderboardUploadScoreMethodKeepBest,
        r.a, nullptr, 0);
  else
    call = SteamAPI_ISteamUserStats_DownloadLeaderboardEntries(s, it->second, (ELeaderboardDataRequest)r.a, r.b, r.c);
  if (call == k_uAPICallInvalid) return false;
  waiting[call] = std::move(r);
  return true;
}

template <class T> bool answer(SteamAPICall_t call, T &result) {
  bool error = false;
  return SteamAPI_ManualDispatch_GetAPICallResult(steamPipe, call, &result, sizeof result, T::k_iCallback, &error) &&
         !error;
}

void onAnswer(SteamAPICall_t call) {
  const auto it = waiting.find(call);
  if (it == waiting.end()) return;
  const Request r = std::move(it->second);
  waiting.erase(it);

  if (r.finding) {
    LeaderboardFindResult_t f{};
    if (!answer(call, f)) return failed(r, kNoAnswer);
    if (!f.m_bLeaderboardFound) return failed(r, kNoBoard);
    boards[r.board] = f.m_hSteamLeaderboard;
    if (!ask(r)) failed(r, kNoAnswer);
  } else if (r.submit) {
    LeaderboardScoreUploaded_t u{};
    if (!answer(call, u) || !u.m_bSuccess) return failed(r, kNoAnswer);
    pushEvent(kScoreSent, u.m_bScoreChanged ? u.m_nGlobalRankNew : 0, r.board);
  } else {
    LeaderboardScoresDownloaded_t d{};
    if (!answer(call, d)) return failed(r, kNoAnswer);
    auto list = std::make_shared<Scores>();
    for (int i = 0; i < d.m_cEntryCount; ++i) {
      LeaderboardEntry_t e{};
      if (SteamAPI_ISteamUserStats_GetDownloadedLeaderboardEntry(stats(), d.m_hSteamLeaderboardEntries, i, &e,
                                                                 nullptr, 0))
        list->push_back({e.m_steamIDUser.ConvertToUint64(), e.m_nGlobalRank, e.m_nScore});
    }
    const int count = (int)list->size();
    pushEvent(kScores, count, r.board, std::move(list));
  }
}

// ---- hooks ----

void onFrame() {
  if (!ok) return;
  SteamAPI_ManualDispatch_RunFrame(steamPipe);
  CallbackMsg_t msg;
  while (SteamAPI_ManualDispatch_GetNextCallback(steamPipe, &msg)) {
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
        // 0: unlocked; otherwise the value of SteamAchievementProgress
        pushEvent(kAchievement, (int)e->m_nCurProgress, name);
        break;
      }
      case SteamAPICallCompleted_t::k_iCallback:
        onAnswer(reinterpret_cast<SteamAPICallCompleted_t *>(msg.m_pubParam)->m_hAsyncCall);
        break;
      case FloatingGamepadTextInputDismissed_t::k_iCallback:
        pushEvent(kKeyboard, 0);
        break;
      case SteamShutdown_t::k_iCallback:
        pushEvent(kQuit, 0);
        break;
      case DlcInstalled_t::k_iCallback: {
        auto *e = reinterpret_cast<DlcInstalled_t *>(msg.m_pubParam);
        pushEvent(kDlc, (int)e->m_nAppID);
        break;
      }
      default:
        break;
    }
    SteamAPI_ManualDispatch_FreeLastCallback(steamPipe);
  }
}

void onUnload() {
  if (!ok) return;
  SteamAPI_Shutdown();
  ok = false;
  waiting.clear();
  boards.clear();
  initError = "Steam was shut down";
}

// ---- start ----

// SteamRestart%(appid%) - 1: Steam starts the game again, end the program now.
// Always 0 in the IDE: Steam would start the installed game, not the program
// that is being written.
void cmdRestart(bltz_call *c) {
  if (triedInit) {
    core->error(c, "SteamRestart must come before SteamInit");
    return;
  }
  const int appid = core->arg_int(c, 0);
  retBool(c, appid > 0 && devAppId() < 0 && SteamAPI_RestartAppIfNecessary((uint32)appid));
}

// SteamInit%(appid%=0) - 1 if Steam is ready. appid > 0 replaces steam_appid.txt;
// without it a program in the IDE gets the app ID of its project.
void cmdInit(bltz_call *c) {
  if (!ok && !triedInit) {
    triedInit = true;
    const int appid = core->arg_int(c, 0);
    setAppId(appid > 0 ? appid : devAppId());
    SteamErrMsg err{};
    if (SteamAPI_InitFlat(&err) == k_ESteamAPIInitResult_OK) {
      ok = true;
      initError.clear();
      SteamAPI_ManualDispatch_Init();   // after the init, says the SDK
      steamPipe = SteamAPI_GetHSteamPipe();
    } else {
      initError = err[0] ? err : "Steam could not be started";
    }
  }
  retBool(c, ok);
}

void cmdInitError(bltz_call *c) { retText(c, initError.c_str()); }
void cmdRunning(bltz_call *c) { retBool(c, ok); }
void cmdShutdown(bltz_call *) { onUnload(); }

void cmdAppId(bltz_call *c) {
  auto *u = utils();
  core->return_int(c, u ? (int32_t)SteamAPI_ISteamUtils_GetAppID(u) : 0);
}

void cmdUserName(bltz_call *c) {
  auto *f = friends();
  retText(c, f ? SteamAPI_ISteamFriends_GetPersonaName(f) : "");
}

void cmdUserId(bltz_call *c) {
  auto *u = user();
  retText(c, u ? std::to_string((unsigned long long)SteamAPI_ISteamUser_GetSteamID(u)).c_str() : "");
}

void cmdLanguage(bltz_call *c) {
  auto *a = apps();
  retText(c, a ? SteamAPI_ISteamApps_GetCurrentGameLanguage(a) : "");
}

// SteamOwned%(appid%=0) - 0: this game
void cmdOwned(bltz_call *c) {
  auto *a = apps();
  const int appid = core->arg_int(c, 0);
  retBool(c, a && (appid > 0 ? SteamAPI_ISteamApps_BIsSubscribedApp(a, (AppId_t)appid)
                             : SteamAPI_ISteamApps_BIsSubscribed(a)));
}

void cmdDlcInstalled(bltz_call *c) {
  auto *a = apps();
  const int appid = core->arg_int(c, 0);
  retBool(c, a && appid > 0 && SteamAPI_ISteamApps_BIsDlcInstalled(a, (AppId_t)appid));
}

void cmdBranch(bltz_call *c) {
  auto *a = apps();
  char name[256] = "";
  if (!a || !SteamAPI_ISteamApps_GetCurrentBetaName(a, name, sizeof name)) name[0] = 0;
  name[sizeof name - 1] = 0;
  retText(c, name);
}

void cmdBuildId(bltz_call *c) {
  auto *a = apps();
  core->return_int(c, a ? SteamAPI_ISteamApps_GetAppBuildId(a) : 0);
}

// ---- overlay ----

void cmdOverlayEnabled(bltz_call *c) {
  auto *u = utils();
  retBool(c, u && SteamAPI_ISteamUtils_IsOverlayEnabled(u));
}

// SteamOverlay(dialog$="") - "", "friends", "achievements", "settings" ...
void cmdOverlay(bltz_call *c) {
  auto *f = friends();
  if (!f) return;
  const char *d = str(c, 0);
  SteamAPI_ISteamFriends_ActivateGameOverlay(f, d[0] ? d : "friends");
}

void cmdOverlayWeb(bltz_call *c) {
  if (auto *f = friends())
    SteamAPI_ISteamFriends_ActivateGameOverlayToWebPage(f, str(c, 0),
                                                        k_EActivateGameOverlayToWebPageMode_Default);
}

// SteamOverlayStore(appid%=0) - 0: this game
void cmdOverlayStore(bltz_call *c) {
  auto *f = friends();
  auto *u = utils();
  if (!f || !u) return;
  const int appid = core->arg_int(c, 0);
  SteamAPI_ISteamFriends_ActivateGameOverlayToStore(
      f, appid > 0 ? (AppId_t)appid : SteamAPI_ISteamUtils_GetAppID(u), k_EOverlayToStoreFlag_None);
}

// ---- achievements ----

void cmdAchCount(bltz_call *c) {
  auto *s = stats();
  core->return_int(c, s ? (int32_t)SteamAPI_ISteamUserStats_GetNumAchievements(s) : 0);
}

void cmdAchName(bltz_call *c) {
  auto *s = stats();
  const int i = core->arg_int(c, 0);
  const bool valid = s && i >= 0 && (uint32)i < SteamAPI_ISteamUserStats_GetNumAchievements(s);
  retText(c, valid ? SteamAPI_ISteamUserStats_GetAchievementName(s, (uint32)i) : "");
}

void achText(bltz_call *c, const char *key) {
  auto *s = stats();
  retText(c, s ? SteamAPI_ISteamUserStats_GetAchievementDisplayAttribute(s, str(c, 0), key) : "");
}
void cmdAchTitle(bltz_call *c) { achText(c, "name"); }
void cmdAchText(bltz_call *c) { achText(c, "desc"); }

// SteamAchievement%(name$) - 1 unlocked, 0 locked, -1 unknown name or no Steam
void cmdAch(bltz_call *c) {
  auto *s = stats();
  bool got = false;
  if (s && SteamAPI_ISteamUserStats_GetAchievement(s, str(c, 0), &got)) retBool(c, got);
  else core->return_int(c, -1);
}

void cmdSetAch(bltz_call *c) {
  auto *s = stats();
  retBool(c, s && SteamAPI_ISteamUserStats_SetAchievement(s, str(c, 0)));
}

void cmdClearAch(bltz_call *c) {
  auto *s = stats();
  retBool(c, s && SteamAPI_ISteamUserStats_ClearAchievement(s, str(c, 0)));
}

// Only shows a message; unlocking stays the job of SteamSetAchievement
void cmdAchProgress(bltz_call *c) {
  auto *s = stats();
  const int value = core->arg_int(c, 1), max = core->arg_int(c, 2);
  retBool(c, s && value > 0 && max > value &&
                 SteamAPI_ISteamUserStats_IndicateAchievementProgress(s, str(c, 0), (uint32)value, (uint32)max));
}

// ---- stats ----

// 0 unknown name or no Steam, 1 integer, 2 float
int readStat(const char *name, int32 &i, float &f) {
  auto *s = stats();
  if (!s) return 0;
  if (SteamAPI_ISteamUserStats_GetStatInt32(s, name, &i)) return 1;
  if (SteamAPI_ISteamUserStats_GetStatFloat(s, name, &f)) return 2;
  return 0;
}

void cmdStatType(bltz_call *c) {
  int32 i = 0;
  float f = 0;
  core->return_int(c, readStat(str(c, 0), i, f));
}

// Reading converts, so a program need not know how the stat was set up
void cmdStat(bltz_call *c) {
  int32 i = 0;
  float f = 0;
  if (readStat(str(c, 0), i, f) == 2) {
    if (std::isnan(f)) i = 0;
    else if (f <= -2147483648.0f) i = INT32_MIN;
    else if (f >= 2147483648.0f) i = INT32_MAX;
    else i = (int32)std::lround(f);
  }
  core->return_int(c, i);
}

void cmdStatFloat(bltz_call *c) {
  int32 i = 0;
  float f = 0;
  const int type = readStat(str(c, 0), i, f);
  core->return_float(c, type == 1 ? (float)i : f);
}

// An integer fits a float stat as well
void cmdSetStat(bltz_call *c) {
  int32 i = 0;
  float f = 0;
  const char *name = str(c, 0);
  const int value = core->arg_int(c, 1);
  switch (readStat(name, i, f)) {
    case 1:  retBool(c, SteamAPI_ISteamUserStats_SetStatInt32(stats(), name, value)); break;
    case 2:  retBool(c, SteamAPI_ISteamUserStats_SetStatFloat(stats(), name, (float)value)); break;
    default: retBool(c, false);
  }
}

// Only for float stats: an integer one would lose the fraction without a word
void cmdSetStatFloat(bltz_call *c) {
  auto *s = stats();
  retBool(c, s && SteamAPI_ISteamUserStats_SetStatFloat(s, str(c, 0), core->arg_float(c, 1)));
}

void cmdStore(bltz_call *c) {
  auto *s = stats();
  retBool(c, s && SteamAPI_ISteamUserStats_StoreStats(s));
}

void cmdResetStats(bltz_call *c) {
  auto *s = stats();
  retBool(c, s && SteamAPI_ISteamUserStats_ResetAllStats(s, core->arg_int(c, 0) != 0));
}

// ---- cloud ----

bool cloudWrite(const char *name, const void *data, size_t size) {
  auto *r = cloud();
  return r && name[0] && size <= k_unMaxCloudFileChunkSize &&
         SteamAPI_ISteamRemoteStorage_FileWrite(r, name, data, (int32)size);
}

bool cloudRead(const char *name, std::vector<char> &data) {
  auto *r = cloud();
  if (!r || !SteamAPI_ISteamRemoteStorage_FileExists(r, name)) return false;
  const int32 size = SteamAPI_ISteamRemoteStorage_GetFileSize(r, name);
  if (size < 0) return false;
  data.resize((size_t)size);
  return size == 0 || SteamAPI_ISteamRemoteStorage_FileRead(r, name, data.data(), size) == size;
}

// Cloud name when the program gives none: the file name without its folder
std::string cloudName(const char *name, const char *file) {
  return name[0] ? std::string(name) : fs::u8path(file).filename().u8string();
}

void cmdCloudEnabled(bltz_call *c) {
  auto *r = cloud();
  retBool(c, r && SteamAPI_ISteamRemoteStorage_IsCloudEnabledForAccount(r) &&
                 SteamAPI_ISteamRemoteStorage_IsCloudEnabledForApp(r));
}

// SteamCloudSave%(file$,name$="") - copies a file of the computer into the cloud
void cmdCloudSave(bltz_call *c) {
  const char *file = str(c, 0);
  bool done = false;
  try {   // no C++ exception may leave the plugin
    std::error_code ec;
    const fs::path path = fs::u8path(file);
    if (cloud() && fs::is_regular_file(path, ec)) {
      const auto size = fs::file_size(path, ec);
      if (!ec && size <= k_unMaxCloudFileChunkSize) {
        std::vector<char> data((size_t)size);
        std::ifstream in(path, std::ios::binary);
        in.read(data.data(), (std::streamsize)size);
        done = in && cloudWrite(cloudName(str(c, 1), file).c_str(), data.data(), data.size());
      }
    }
  } catch (const std::exception &) {
    done = false;
  }
  retBool(c, done);
}

// SteamCloudLoad%(file$,name$="") - copies a file from the cloud to the computer.
// Written next to the target first: a failure never damages an existing file.
void cmdCloudLoad(bltz_call *c) {
  const char *file = str(c, 0);
  bool done = false;
  try {
    std::vector<char> data;
    if (file[0] && cloudRead(cloudName(str(c, 1), file).c_str(), data)) {
      const fs::path path = fs::u8path(file);
      fs::path part = path;
      part += ".part";
      std::error_code ec;
      {
        std::ofstream out(part, std::ios::binary | std::ios::trunc);
        out.write(data.data(), (std::streamsize)data.size());
        out.close();
        done = !out.fail();
      }
      if (done) {
        fs::rename(part, path, ec);   // replaces an existing file
        done = !ec;
      }
      if (!done) fs::remove(part, ec);
    }
  } catch (const std::exception &) {
    done = false;
  }
  retBool(c, done);
}

void cmdCloudWriteBank(bltz_call *c) {
  int32_t size = 0;
  const uint8_t *data = banks->access(c, core->arg_int(c, 1), &size);
  if (!data) return;   // the host reports "Bank does not exist"
  retBool(c, cloudWrite(str(c, 0), data, (size_t)size));
}

// SteamCloudReadBank%(name$) - a new bank (FreeBank), 0 if there is no such file
void cmdCloudReadBank(bltz_call *c) {
  int32_t handle = 0;
  try {
    std::vector<char> data;
    if (cloudRead(str(c, 0), data)) {
      handle = banks->create(c, (int32_t)data.size());
      int32_t size = 0;
      uint8_t *to = handle ? banks->access(c, handle, &size) : nullptr;
      if (to && !data.empty() && (size_t)size >= data.size()) std::memcpy(to, data.data(), data.size());
    }
  } catch (const std::exception &) {
    handle = 0;
  }
  core->return_int(c, handle);
}

void cmdCloudExists(bltz_call *c) {
  auto *r = cloud();
  retBool(c, r && SteamAPI_ISteamRemoteStorage_FileExists(r, str(c, 0)));
}

void cmdCloudSize(bltz_call *c) {
  auto *r = cloud();
  const char *name = str(c, 0);
  const bool there = r && SteamAPI_ISteamRemoteStorage_FileExists(r, name);
  core->return_int(c, there ? SteamAPI_ISteamRemoteStorage_GetFileSize(r, name) : 0);
}

void cmdCloudDelete(bltz_call *c) {
  auto *r = cloud();
  retBool(c, r && SteamAPI_ISteamRemoteStorage_FileDelete(r, str(c, 0)));
}

void cmdCloudCount(bltz_call *c) {
  auto *r = cloud();
  core->return_int(c, r ? SteamAPI_ISteamRemoteStorage_GetFileCount(r) : 0);
}

void cmdCloudName(bltz_call *c) {
  auto *r = cloud();
  const int i = core->arg_int(c, 0);
  int32 size = 0;
  const bool valid = r && i >= 0 && i < SteamAPI_ISteamRemoteStorage_GetFileCount(r);
  retText(c, valid ? SteamAPI_ISteamRemoteStorage_GetFileNameAndSize(r, i, &size) : "");
}

void cloudSpace(bltz_call *c, bool onlyFree) {
  auto *r = cloud();
  uint64 total = 0, available = 0;
  if (!r || !SteamAPI_ISteamRemoteStorage_GetQuota(r, &total, &available)) total = available = 0;
  core->return_int(c, clampInt(onlyFree ? available : total));
}
void cmdCloudTotal(bltz_call *c) { cloudSpace(c, false); }
void cmdCloudFree(bltz_call *c) { cloudSpace(c, true); }

// ---- leaderboards ----

// SteamGetScores%(board$,mode%=0,count%=10,start%=1) - 1 if asked; the answer is
// the event SteamEventScores
void cmdGetScores(bltz_call *c) {
  const int mode = core->arg_int(c, 1);
  int count = core->arg_int(c, 2), first = core->arg_int(c, 3);
  if (mode < k_ELeaderboardDataRequestGlobal || mode > k_ELeaderboardDataRequestFriends) {
    core->error(c, "SteamGetScores: mode must be SteamScoresTop, SteamScoresAround or SteamScoresFriends");
    return;
  }
  count = count < 1 ? 1 : count > 1000 ? 1000 : count;
  first = first < 1 ? 1 : first > 2000000000 ? 2000000000 : first;
  int start = first, end = first + count - 1;
  if (mode == k_ELeaderboardDataRequestGlobalAroundUser) {   // relative to the player
    start = -((count - 1) / 2);
    end = start + count - 1;
  }
  const char *board = str(c, 0);
  retBool(c, board[0] && ask({false, board, mode, start, end, false}));
}

// SteamSubmitScore%(board$,score%,force%=0) - 1 if sent; the answer is the event
// SteamEventScoreSent
void cmdSubmitScore(bltz_call *c) {
  const char *board = str(c, 0);
  retBool(c, board[0] && ask({true, board, core->arg_int(c, 1), core->arg_int(c, 2) != 0, 0, false}));
}

// Players on the board, known after the first answer about it
void cmdScorePlayers(bltz_call *c) {
  auto *s = stats();
  const auto it = boards.find(str(c, 0));
  core->return_int(c, s && it != boards.end() ? SteamAPI_ISteamUserStats_GetLeaderboardEntryCount(s, it->second) : 0);
}

const Score *score(bltz_call *c) {   // of the current event, index from 0
  const int i = core->arg_int(c, 0);
  return current.scores && i >= 0 && (size_t)i < current.scores->size() ? &(*current.scores)[(size_t)i] : nullptr;
}
void cmdScoreCount(bltz_call *c) { core->return_int(c, current.scores ? (int32_t)current.scores->size() : 0); }
void cmdScoreRank(bltz_call *c) { const Score *s = score(c); core->return_int(c, s ? s->rank : 0); }
void cmdScoreValue(bltz_call *c) { const Score *s = score(c); core->return_int(c, s ? s->value : 0); }
void cmdScoreUserId(bltz_call *c) {
  const Score *s = score(c);
  retText(c, s ? std::to_string((unsigned long long)s->user).c_str() : "");
}
void cmdScoreName(bltz_call *c) {
  const Score *s = score(c);
  auto *f = friends();
  retText(c, s && f ? SteamAPI_ISteamFriends_GetFriendPersonaName(f, s->user) : "");
}

// ---- what friends see ----

// SteamSetPresence%(key$,value$="") - "" deletes the key
void cmdSetPresence(bltz_call *c) {
  auto *f = friends();
  retBool(c, f && SteamAPI_ISteamFriends_SetRichPresence(f, str(c, 0), str(c, 1)));
}

void cmdClearPresence(bltz_call *) {
  if (auto *f = friends()) SteamAPI_ISteamFriends_ClearRichPresence(f);
}

// ---- Steam Deck and other Steam hardware ----

void cmdHardware(bltz_call *c) {
  auto *u = utils();
  core->return_int(c, u ? (int32_t)SteamAPI_ISteamUtils_IsRunningOnSteamHardware(u) : 0);
}

void cmdHardwareConfig(bltz_call *c) {
  auto *u = utils();
  core->return_int(c, u ? (int32_t)SteamAPI_ISteamUtils_GetSteamHardwareDefaultConfig(u) : 0);
}

void cmdProton(bltz_call *c) {
  auto *u = utils();
  retBool(c, u && SteamAPI_ISteamUtils_IsRunningUnderProton(u));
}

void cmdBigPicture(bltz_call *c) {
  auto *u = utils();
  retBool(c, u && SteamAPI_ISteamUtils_IsSteamInBigPictureMode(u));
}

// SteamKeyboard%(x%,y%,width%,height%,mode%=0) - the text field, so that the
// keyboard does not cover it; the keys arrive like those of a real keyboard
void cmdKeyboard(bltz_call *c) {
  const int mode = core->arg_int(c, 4);
  if (mode < k_EFloatingGamepadTextInputModeModeSingleLine || mode > k_EFloatingGamepadTextInputModeModeNumeric) {
    core->error(c, "SteamKeyboard: mode must be 0 (line), 1 (several lines), 2 (e-mail) or 3 (numbers)");
    return;
  }
  auto *u = utils();
  retBool(c, u && SteamAPI_ISteamUtils_ShowFloatingGamepadTextInput(
                      u, (EFloatingGamepadTextInputMode)mode, core->arg_int(c, 0), core->arg_int(c, 1),
                      core->arg_int(c, 2), core->arg_int(c, 3)));
}

void cmdHideKeyboard(bltz_call *) {
  if (auto *u = utils()) SteamAPI_ISteamUtils_DismissFloatingGamepadTextInput(u);
}

// ---- events ----

void cmdNextEvent(bltz_call *c) {
  if (events.empty()) {
    current = {};
  } else {
    current = events.front();
    events.pop_front();
  }
  core->return_int(c, current.type);
}
void cmdEventValue(bltz_call *c) { core->return_int(c, current.value); }
void cmdEventText(bltz_call *c) { retText(c, current.text.c_str()); }

// ---- description ----

#define CMD(n, r, p, h, f) { sizeof(bltz_command), n, r, p, h, f }

const bltz_command commands[] = {
  // start
  CMD("SteamRestart",          "%", "appid%",       "Before SteamInit: 1 if Steam starts the game again, then End the program", cmdRestart),
  CMD("SteamInit",             "%", "appid%=0",     "Starts Steam, 1 if it runs; appid > 0 replaces steam_appid.txt", cmdInit),
  CMD("SteamInitError",        "$", "",             "Why Steam did not start, \"\" when it runs", cmdInitError),
  CMD("SteamRunning",          "%", "",             "1 while Steam runs",                         cmdRunning),
  CMD("SteamShutdown",         "",  "",             "Shuts Steam down (also done at the end)",    cmdShutdown),
  CMD("SteamAppID",            "%", "",             "The app ID of the game",                     cmdAppId),
  CMD("SteamUserName",         "$", "",             "The player's persona name",                  cmdUserName),
  CMD("SteamUserID",           "$", "",             "The player's Steam ID (64 bits, so a string)", cmdUserId),
  CMD("SteamLanguage",         "$", "",             "Language of the game: \"english\", \"german\" ...", cmdLanguage),
  CMD("SteamOwned",            "%", "appid%=0",     "1 if the player owns the app; 0 = this game", cmdOwned),
  CMD("SteamDLCInstalled",     "%", "appid%",       "1 if the DLC is owned and installed",        cmdDlcInstalled),
  CMD("SteamBranch",           "$", "",             "Name of the beta branch, \"\" on the default branch", cmdBranch),
  CMD("SteamBuildID",          "%", "",             "Build number on Steam, 0 if not started from there", cmdBuildId),
  // overlay
  CMD("SteamOverlayEnabled",   "%", "",             "1 once the overlay has hooked the window",   cmdOverlayEnabled),
  CMD("SteamOverlay",          "",  "dialog$=\"\"", "Opens the overlay: \"friends\", \"achievements\" ...", cmdOverlay),
  CMD("SteamOverlayWeb",       "",  "url$",         "Opens a web page in the overlay (with https://)", cmdOverlayWeb),
  CMD("SteamOverlayStore",     "",  "appid%=0",     "Opens a store page in the overlay; 0 = this game", cmdOverlayStore),
  // achievements
  CMD("SteamAchievementCount", "%", "",             "Number of achievements",                     cmdAchCount),
  CMD("SteamAchievementName",  "$", "index%",       "API name of an achievement, from 0",         cmdAchName),
  CMD("SteamAchievementTitle", "$", "name$",        "Title shown to the player, in the game's language", cmdAchTitle),
  CMD("SteamAchievementText",  "$", "name$",        "Description shown to the player",            cmdAchText),
  CMD("SteamAchievement",      "%", "name$",        "1 unlocked, 0 locked, -1 unknown",           cmdAch),
  CMD("SteamSetAchievement",   "%", "name$",        "Unlocks an achievement; SteamStoreStats sends it", cmdSetAch),
  CMD("SteamClearAchievement", "%", "name$",        "Locks an achievement again (for tests)",     cmdClearAch),
  CMD("SteamAchievementProgress", "%", "name$,value%,max%", "Shows \"value of max\" to the player; does not unlock", cmdAchProgress),
  // stats
  CMD("SteamStatType",         "%", "name$",        "0 unknown, 1 integer, 2 float",              cmdStatType),
  CMD("SteamStat",             "%", "name$",        "Value of a stat as an integer",              cmdStat),
  CMD("SteamStatFloat",        "#", "name$",        "Value of a stat as a float",                 cmdStatFloat),
  CMD("SteamSetStat",          "%", "name$,value%", "Sets a stat, 0 if Steam refuses; SteamStoreStats sends it", cmdSetStat),
  CMD("SteamSetStatFloat",     "%", "name$,value#", "Sets a float stat, 0 if Steam refuses",      cmdSetStatFloat),
  CMD("SteamStoreStats",       "%", "",             "Sends stats and achievements to Steam",      cmdStore),
  CMD("SteamResetStats",       "%", "achievements%=0", "Sets all stats back, with 1 also the achievements (for tests)", cmdResetStats),
  // cloud
  CMD("SteamCloudEnabled",     "%", "",             "1 if the player and the game use the cloud", cmdCloudEnabled),
  CMD("SteamCloudSave",        "%", "file$,name$=\"\"", "Copies a file into the cloud, 1 if it worked", cmdCloudSave),
  CMD("SteamCloudLoad",        "%", "file$,name$=\"\"", "Copies a file from the cloud to the computer, 1 if it worked", cmdCloudLoad),
  CMD("SteamCloudWriteBank",   "%", "name$,bank%",  "Writes a bank into the cloud, 1 if it worked", cmdCloudWriteBank),
  CMD("SteamCloudReadBank",    "%", "name$",        "A new bank with a file from the cloud, 0 if there is none", cmdCloudReadBank),
  CMD("SteamCloudExists",      "%", "name$",        "1 if the file is in the cloud",              cmdCloudExists),
  CMD("SteamCloudSize",        "%", "name$",        "Size of a file in the cloud in bytes",       cmdCloudSize),
  CMD("SteamCloudDelete",      "%", "name$",        "Deletes a file from the cloud",              cmdCloudDelete),
  CMD("SteamCloudCount",       "%", "",             "Number of files in the cloud",               cmdCloudCount),
  CMD("SteamCloudName",        "$", "index%",       "Name of a file in the cloud, from 0",        cmdCloudName),
  CMD("SteamCloudTotal",       "%", "",             "Space in the cloud in bytes",                cmdCloudTotal),
  CMD("SteamCloudFree",        "%", "",             "Free space in the cloud in bytes",           cmdCloudFree),
  // leaderboards
  CMD("SteamGetScores",        "%", "board$,mode%=0,count%=10,start%=1", "Asks for scores (SteamScores...); they come with SteamEventScores", cmdGetScores),
  CMD("SteamSubmitScore",      "%", "board$,score%,force%=0", "Sends a score, only a better one counts; force 1 = always", cmdSubmitScore),
  CMD("SteamScorePlayers",     "%", "board$",       "Players on a leaderboard, known after its first event", cmdScorePlayers),
  CMD("SteamScoreCount",       "%", "",             "Number of scores that came with the current event", cmdScoreCount),
  CMD("SteamScoreRank",        "%", "index%",       "Rank of a score of the current event, index from 0", cmdScoreRank),
  CMD("SteamScoreValue",       "%", "index%",       "The score itself",                           cmdScoreValue),
  CMD("SteamScoreName",        "$", "index%",       "Name of the player with this score",         cmdScoreName),
  CMD("SteamScoreUserID",      "$", "index%",       "Steam ID of the player with this score",     cmdScoreUserId),
  // what friends see
  CMD("SteamSetPresence",      "%", "key$,value$=\"\"", "What friends see, for example key \"status\"; \"\" deletes it", cmdSetPresence),
  CMD("SteamClearPresence",    "",  "",             "Deletes everything set with SteamSetPresence", cmdClearPresence),
  // Steam Deck and other Steam hardware
  CMD("SteamHardware",         "%", "",             "The Steam device (SteamHardware...), 0 on other computers", cmdHardware),
  CMD("SteamHardwareConfig",   "%", "",             "Suggested graphics settings (SteamConfig...), 0 if none", cmdHardwareConfig),
  CMD("SteamProton",           "%", "",             "1 if the Windows program runs on Linux through Proton", cmdProton),
  CMD("SteamBigPicture",       "%", "",             "1 if Steam is in Big Picture mode",          cmdBigPicture),
  CMD("SteamKeyboard",         "%", "x%,y%,width%,height%,mode%=0", "Opens Steam's on-screen keyboard for a text field, 1 if shown", cmdKeyboard),
  CMD("SteamHideKeyboard",     "",  "",             "Closes the on-screen keyboard",              cmdHideKeyboard),
  // events
  CMD("SteamNextEvent",        "%", "",             "Kind of the next event (SteamEvent...), 0 if none", cmdNextEvent),
  CMD("SteamEventValue",       "%", "",             "Value of the current event",                 cmdEventValue),
  CMD("SteamEventText",        "$", "",             "Text of the current event",                  cmdEventText),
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

// Constants for the program: first what SteamNextEvent() returns
#define KINT(n, v) { sizeof(bltz_constant), n, "%", v, 0.0f, nullptr }
const bltz_constant constants[] = {
  KINT("SteamEventOverlay",     kOverlay),       // value: 1 opened, 0 closed
  KINT("SteamEventStats",       kStats),         // value: EResult, 1 = OK
  KINT("SteamEventStored",      kStored),        // value: EResult, 1 = OK
  KINT("SteamEventAchievement", kAchievement),   // text: name; value: progress, 0 = unlocked
  KINT("SteamEventQuit",        kQuit),          // Steam is closing: save and End
  KINT("SteamEventDLC",         kDlc),           // value: app ID of the DLC just installed
  // text: board; value: number of scores, -1 no such board, -2 no answer
  KINT("SteamEventScores",      kScores),
  // text: board; value: new rank, 0 the old score was better, -1 / -2 as above
  KINT("SteamEventScoreSent",   kScoreSent),
  KINT("SteamEventKeyboard",    kKeyboard),      // the on-screen keyboard was closed
  // SteamGetScores
  KINT("SteamScoresTop",        k_ELeaderboardDataRequestGlobal),
  KINT("SteamScoresAround",     k_ELeaderboardDataRequestGlobalAroundUser),
  KINT("SteamScoresFriends",    k_ELeaderboardDataRequestFriends),
  // SteamHardware
  KINT("SteamHardwareDeck",     k_ESteamHardwareTypeSteamDeck),
  KINT("SteamHardwareMachine",  k_ESteamHardwareTypeSteamMachine),
  KINT("SteamHardwareFrame",    k_ESteamHardwareTypeSteamFrame),
  // SteamHardwareConfig
  KINT("SteamConfigLow",        k_ESteamHardwareDefaultConfigLow),
  KINT("SteamConfigMedium",     k_ESteamHardwareDefaultConfigMedium),
  KINT("SteamConfigHigh",       k_ESteamHardwareDefaultConfigHigh),
  KINT("SteamConfigMax",        k_ESteamHardwareDefaultConfigMax),
  KINT("SteamConfigDeck",       k_ESteamHardwareDefaultConfigSteamDeck),
  KINT("SteamConfigMachine",    k_ESteamHardwareDefaultConfigSteamMachine),
  KINT("SteamConfigFrame",      k_ESteamHardwareDefaultConfigSteamFrame),
};

const bltz_plugin plugin = {
  sizeof(bltz_plugin),
  BLTZ_PLUGIN_ABI,
  "bltzsteam",
  "0.6.0",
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
  core  = static_cast<const bltz_core_v1 *>(host->get_interface(BLTZ_CORE, 1));
  banks = static_cast<const bltz_bank_v1 *>(host->get_interface(BLTZ_BANK, 1));
  if (!core || !banks) return nullptr;
  return &plugin;
}
