# Steam for BLTZNXT games

How to use Steamworks in your own BLTZNXT game and how to get it onto Steam: setting up the plugin,
achievements, stats, cloud saves and the overlay, the game folder, and the upload with Valve's
`steamcmd`. The concept behind it is in [STEAM.md](STEAM.md) (German).

> **Experimental.** The Steam commands were tried against Valve's test app 480 ("Spacewar") on
> Windows. No game has gone all the way through Steam with BLTZNXT yet: that needs an App ID of
> our own. If you publish with BLTZNXT, you are among the first to try it. Please tell us what
> works and what does not in the [issues on GitHub](https://github.com/Farbfinsternis/bltznxt/issues).

What is tested and what is not:

| Part | Tested |
|---|---|
| Achievements, stats, cloud saves, overlay, reading leaderboards, rich presence | on Windows against app 480 with the real Steam client |
| Sending scores to a leaderboard | no: an entry would be public and could not be deleted |
| Every command without Steam (returns 0 or "", the program keeps running) | Windows and Linux |
| Setting up the plugin, the game folder, the check and the scripts for `steamcmd` | Windows and Linux, automatic tests |
| `SteamRestart`, a real upload, Auto-Cloud, a game started by Steam | no: needs an App ID of your own |
| Linux with the Steam client, Steam Deck | no |

## What you need

- **A Steamworks account** and an App ID for your game. Valve charges a fee of 100 USD per game
  (Steam Direct). You get it back with a payment once the game has made 1,000 USD on Steam
  ([Valve: App Credit](https://partner.steamgames.com/doc/gettingstarted/appfee), as of 10 December 2026).
- **The Steamworks SDK, version 1.65 or newer**, from
  [Valve's download page](https://partner.steamgames.com/downloads/list) (you sign in there). BLTZNXT
  does not contain it: Valve does not allow passing it on. Unpack it anywhere.
- **The Steam client**, running and signed in, whenever you try the Steam commands.

## Setting up the plugin

The Steam commands come from the plugin `bltzsteam`. BLTZNXT brings its source code; you build it
once on your computer with your copy of the SDK.

- **In the IDE:** *Program › Set Up Steam (experimental)...*, choose the folder of the SDK (the folder
  itself or the one with `sdk` in it). The IDE remembers it. If you use a Steam command before the
  plugin is set up, the IDE offers the set-up instead of the error message.
- **Without the IDE:** `sdk\steam\build.bat <SDK folder>` on Windows, `sdk/steam/build.sh <SDK folder>`
  on Linux.

Both check the SDK version first, build the plugin into `plugins/bltzsteam` of BLTZNXT and copy
Valve's `steam_api64.dll` (Windows) or `libsteam_api.so` (Linux) next to it. From then on every
program can use the commands. A new SDK needs a new build.

**Try it:** `samples/steam` has five examples for Valve's test app 480: `steam480.bb` (app, player,
achievements), `steam480_stats.bb`, `steam480_cloud.bb`, `steam480_overlay.bb` (graphics window with
the overlay) and `steam480_scores.bb`. They change your account in Spacewar a little and put
everything back afterwards; stats can only be reset all together.

## Steam in your game

```blitzbasic
; Before anything else: started outside Steam, Steam starts the game again.
; From the IDE this always returns 0, so you can work on the program.
If SteamRestart(1234560) Then End

If Not SteamInit()
	; The game still runs; every Steam command returns 0 or "".
	DebugLog "No Steam: " + SteamInitError()
EndIf

Graphics 1280, 720, 0, 2
SetBuffer BackBuffer()
While Not KeyHit(1)
	; Steam answers in events; one look per frame is enough
	Repeat
		ev = SteamNextEvent()
		Select ev
			Case SteamEventOverlay : paused = SteamEventValue()  ; 1 opened, 0 closed
			Case SteamEventQuit    : End  ; save first
		End Select
	Until ev = 0
	; ... the game ...
	If wonTheLevel Then SteamSetAchievement("ACH_WIN_ONE_GAME") : SteamStoreStats()
	Flip
Wend
End
```

- **Rules for all commands:** without Steam, a command returns 0 or "" and the program goes on. What
  takes time returns at once with 1 or 0, the result comes later as an event (`SteamNextEvent`).
  Event kinds and other values are constants of the plugin (`SteamEventStored`, `SteamScoresTop`,
  `SteamHardwareDeck` ...); you do not declare them.
- **Steam IDs have 64 bits**, a Blitz number 32. IDs of players are strings.
- **The App ID:** `SteamInit()` without a number takes the one Steam passes when it starts the game,
  and from the IDE the one in the project. Write the number only into `SteamRestart`; a different
  one in `SteamInit` blocks the upload. Do not ship a `steam_appid.txt`.
- **Achievements, stats and leaderboards** are created on Valve's website first; the commands use
  their API names. `SteamSetAchievement` and `SteamSetStat` only change them on this computer,
  `SteamStoreStats` sends them. Some stats only go up: then `SteamSetStat` with a smaller value
  returns 0.
- **Saved games without any command:** with Auto-Cloud you enter the folders of your saves on
  Valve's website, and Steam syncs them when the game starts and ends
  ([Valve: Steam Cloud](https://partner.steamgames.com/doc/features/cloud)). Try that first. The
  `SteamCloud...` commands are for games that want to decide themselves. Loading writes next to the
  file first and swaps afterwards, so a failed download does not damage an existing save.
- **Steam Deck and other Steam devices:** for graphics settings, ask `SteamHardwareConfig`; it also
  knows devices that came later than your game. `SteamHardware` names the device.

### All commands

**Start and player**

| Command | What it does |
|---|---|
| `SteamRestart(appid)` | Before SteamInit: 1 if Steam starts the game again, then End the program |
| `SteamInit([appid=0])` | Starts Steam, 1 if it runs; appid > 0 replaces steam_appid.txt |
| `SteamInitError$()` | Why Steam did not start, "" when it runs |
| `SteamRunning()` | 1 while Steam runs |
| `SteamShutdown()` | Shuts Steam down (also done at the end) |
| `SteamAppID()` | The app ID of the game |
| `SteamUserName$()` | The player's persona name |
| `SteamUserID$()` | The player's Steam ID (64 bits, so a string) |
| `SteamLanguage$()` | Language of the game: "english", "german" ... |
| `SteamOwned([appid=0])` | 1 if the player owns the app; 0 = this game |
| `SteamDLCInstalled(appid)` | 1 if the DLC is owned and installed |
| `SteamBranch$()` | Name of the beta branch, "" on the default branch |
| `SteamBuildID()` | Build number on Steam, 0 if not started from there |

**Overlay**

| Command | What it does |
|---|---|
| `SteamOverlayEnabled()` | 1 once the overlay has hooked the window |
| `SteamOverlay([dialog$=""])` | Opens the overlay: "friends", "achievements" ... |
| `SteamOverlayWeb(url$)` | Opens a web page in the overlay (with https://) |
| `SteamOverlayStore([appid=0])` | Opens a store page in the overlay; 0 = this game |

**Achievements**

| Command | What it does |
|---|---|
| `SteamAchievementCount()` | Number of achievements |
| `SteamAchievementName$(index)` | API name of an achievement, from 0 |
| `SteamAchievementTitle$(name$)` | Title shown to the player, in the game's language |
| `SteamAchievementText$(name$)` | Description shown to the player |
| `SteamAchievement(name$)` | 1 unlocked, 0 locked, -1 unknown |
| `SteamSetAchievement(name$)` | Unlocks an achievement; SteamStoreStats sends it |
| `SteamClearAchievement(name$)` | Locks an achievement again (for tests) |
| `SteamAchievementProgress(name$, value, max)` | Shows "value of max" to the player; does not unlock |

**Stats**

| Command | What it does |
|---|---|
| `SteamStatType(name$)` | 0 unknown, 1 integer, 2 float |
| `SteamStat(name$)` | Value of a stat as an integer |
| `SteamStatFloat#(name$)` | Value of a stat as a float |
| `SteamSetStat(name$, value)` | Sets a stat, 0 if Steam refuses; SteamStoreStats sends it |
| `SteamSetStatFloat(name$, value#)` | Sets a float stat, 0 if Steam refuses |
| `SteamStoreStats()` | Sends stats and achievements to Steam |
| `SteamResetStats([achievements=0])` | Sets all stats back, with 1 also the achievements (for tests) |

**Cloud**

| Command | What it does |
|---|---|
| `SteamCloudEnabled()` | 1 if the player and the game use the cloud |
| `SteamCloudSave(file$, [name$=""])` | Copies a file into the cloud, 1 if it worked |
| `SteamCloudLoad(file$, [name$=""])` | Copies a file from the cloud to the computer, 1 if it worked |
| `SteamCloudWriteBank(name$, bank)` | Writes a bank into the cloud, 1 if it worked |
| `SteamCloudReadBank(name$)` | A new bank with a file from the cloud, 0 if there is none |
| `SteamCloudExists(name$)` | 1 if the file is in the cloud |
| `SteamCloudSize(name$)` | Size of a file in the cloud in bytes |
| `SteamCloudDelete(name$)` | Deletes a file from the cloud |
| `SteamCloudCount()` | Number of files in the cloud |
| `SteamCloudName$(index)` | Name of a file in the cloud, from 0 |
| `SteamCloudTotal()` | Space in the cloud in bytes |
| `SteamCloudFree()` | Free space in the cloud in bytes |

**Leaderboards**

| Command | What it does |
|---|---|
| `SteamGetScores(board$, [mode=0], [count=10], [start=1])` | Asks for scores (SteamScores...); they come with SteamEventScores |
| `SteamSubmitScore(board$, score, [force=0])` | Sends a score, only a better one counts; force 1 = always |
| `SteamScorePlayers(board$)` | Players on a leaderboard, known after its first event |
| `SteamScoreCount()` | Number of scores that came with the current event |
| `SteamScoreRank(index)` | Rank of a score of the current event, index from 0 |
| `SteamScoreValue(index)` | The score itself |
| `SteamScoreName$(index)` | Name of the player with this score |
| `SteamScoreUserID$(index)` | Steam ID of the player with this score |

**Rich presence**

| Command | What it does |
|---|---|
| `SteamSetPresence(key$, [value$=""])` | What friends see, for example key "status"; "" deletes it |
| `SteamClearPresence()` | Deletes everything set with SteamSetPresence |

**Steam hardware**

| Command | What it does |
|---|---|
| `SteamHardware()` | The Steam device (SteamHardware...), 0 on other computers |
| `SteamHardwareConfig()` | Suggested graphics settings (SteamConfig...), 0 if none |
| `SteamProton()` | 1 if the Windows program runs on Linux through Proton |
| `SteamBigPicture()` | 1 if Steam is in Big Picture mode |
| `SteamKeyboard(x, y, width, height, [mode=0])` | Opens Steam's on-screen keyboard for a text field, 1 if shown |
| `SteamHideKeyboard()` | Closes the on-screen keyboard |

**Events**

| Command | What it does |
|---|---|
| `SteamNextEvent()` | Kind of the next event (SteamEvent...), 0 if none |
| `SteamEventValue()` | Value of the current event |
| `SteamEventText$()` | Text of the current event |

Event kinds: `SteamEventOverlay` (value 1 opened, 0 closed), `SteamEventStats` and `SteamEventStored`
(value 1 = OK), `SteamEventAchievement` (text: name; value: progress, 0 = unlocked),
`SteamEventQuit` (Steam is closing: save and end), `SteamEventDLC` (value: app ID of the DLC),
`SteamEventScores` and `SteamEventScoreSent` (value -1: no such leaderboard, -2: no answer), and
`SteamEventKeyboard`. Leaderboard modes: `SteamScoresTop`, `SteamScoresAround`, `SteamScoresFriends`.
Devices: `SteamHardwareDeck`, `SteamHardwareMachine`, `SteamHardwareFrame`; graphics settings
`SteamConfigLow` to `SteamConfigMax` and `SteamConfigDeck`, `SteamConfigMachine`, `SteamConfigFrame`.
The IDE shows the help text of every command as you type.

## The project

The commands work in any program. For F5 with the App ID, the game folder and the upload, the IDE needs a
BLTZNXT project (*File › New Project...*). Its settings have a section **Steam**:

- **App ID:** the number Valve gave your game. When you press F5, the IDE passes it to the program:
  `SteamInit()` uses it, and `SteamRestart` returns 0 without asking Steam, because Steam would
  start the installed game instead of the one you are working on.
- **Depot for Windows, depot for Linux:** where the files go on Steam. Valve creates the depots with
  the App ID; you find their numbers on the website. A system without a depot is not uploaded.
- **Description of the build:** only you see it, in the list of builds on Valve's website.
- **Beta branch:** empty, the build is uploaded and nobody gets it until you set it live on the
  website. With a branch name, the upload sets it live on that branch. The branch `default` can only
  be set on Valve's website, so the IDE can never release your game by accident.

## The game folder

*Program › Create Game Folder...* makes a clean folder to pass on, with or without Steam: the
program, SDL, the plugins it uses (with `steam_api`), the files from the list in the project settings
and the license texts. Source code, project files, backups and `steam_appid.txt` never go in. List
the pictures, sounds and other files your game loads, in the section **Game folder** of the project
settings: `gfx`, `sounds/*.ogg`, `**/*.png`, and `!gfx/raw` to leave something out. The page shows
what the list finds.

The folder is `release/<Program>-windows` (or `-linux`) next to the project and is always built
without the debugger. It replaces only a folder it created itself.

## Uploading

*Program › Upload to Steam (experimental)...*:

1. **The project is checked first.** Without an App ID, with 480 or without a depot nothing is built.
2. **The game folder of this system is built again**, so an old debug build can never go to Steam.
   For the other system, create the game folder there and put it next to this one
   (`release/<Program>-linux`); it goes along when it is there.
3. **The check**, every line with its reason. ✗ blocks the upload: a different App ID in the program,
   a folder BLTZNXT did not create, a missing program or `steam_api`, `steam_appid.txt` in the folder,
   files that came into the folder after it was created (saved games of a test run would go to every
   player). ! only warns: no icon, no version, missing license texts.
4. **A trial run first.** It writes the scripts and opens `steamcmd` in a window of its own. Type
   your password and the Steam Guard code there; BLTZNXT never sees them. The trial run
   (`"Preview" "1"`) signs in and checks the build, but uploads nothing.
5. **Then the upload.** Afterwards the build is on Steam, but players get it only on the beta branch
   you entered, or once you set it live on the website.

The **account name** for `steamcmd` can be stored in the IDE setting `steam.account`; without it,
the script asks. Valve recommends an account just for builds with only the permissions
*Edit App Metadata* and *Publish App Changes To Steam*
([Valve: Uploading to Steam](https://partner.steamgames.com/doc/sdk/uploading)).

The scripts are in `release/steampipe/` and also work without the IDE: `preview.bat` and
`upload.bat` (Linux: `.sh`), each with its `app_build_<App ID>_....vdf` for SteamPipe. The folder
`output` holds the logs and the cache of `steamcmd`; it can be deleted. On Linux, `steamcmd` from the
SDK is a 32-bit program and needs the matching system libraries; the IDE opens it in the first
terminal it finds (x-terminal-emulator, gnome-terminal, konsole, xfce4-terminal, xterm).

## Releasing on Steam

Valve's rules, as of 10 December 2026 ([Valve: Release Process](https://partner.steamgames.com/doc/store/releasing),
[Coming Soon](https://partner.steamgames.com/doc/store/coming_soon),
[Review Process](https://partner.steamgames.com/doc/store/review_process)):

- **The store page** must be visible as "Coming Soon" for **at least two weeks** before a new game
  can be released.
- **Valve reviews the store page and the build** before release. The review of the store page
  usually takes 3 to 5 business days; Valve asks you to submit at least 7 business days before you
  want the page to go live. The store page is submitted before the build.
- **Two checklists**, store presence and game build, must be complete and approved. The build needs
  to be live on the default branch for the review; you set it live there on the website.
- **Release is a button.** An approved game is not released by itself: you press *Release App* on
  the website when you want.

Valve changes these rules from time to time; the linked pages are what counts.

## Without the IDE

Everything above works from the command line too: build the plugin with `sdk/steam/build.bat` or
`build.sh`, compile with `blitzcc`, put the files together yourself (the plugin DLL, `steam_api` and
your media next to the program), and upload with Valve's `steamcmd` and a script like
`simple_app_build.vdf` from the SDK (`tools/ContentBuilder/scripts`). Without the IDE, `SteamInit()`
takes the App ID from Steam; while you develop, give it as a number or put a `steam_appid.txt` next to the
program (never ship that file).

## Reporting

Steam support is experimental. If something does not work, or if it does, open an issue on
[GitHub](https://github.com/Farbfinsternis/bltznxt/issues) with the system, the SDK version and what
happened. The log of `steamcmd` is in `release/steampipe/output`. Leave out passwords and account
names.
