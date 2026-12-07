; Every command of the Steam plugin without Steam: 0 or "", no crash, the
; program goes on (STEAM.md). SteamInit is only called with the argument
; "init", for systems without a Steam client: there it must fail cleanly.

Print "restart " + SteamRestart(0)

If Instr(Lower(CommandLine()), "init")
	Print "init " + SteamInit(480)
	Print "reason given " + (SteamInitError() <> "" And SteamInitError() <> "SteamInit was not called")
Else
	Print "error: " + SteamInitError()
EndIf

Print "start " + SteamRunning() + SteamAppID() + SteamOwned() + SteamOwned(480) + SteamDLCInstalled(1) + SteamBuildID()
Print "texts [" + SteamUserName() + SteamUserID() + SteamLanguage() + SteamBranch() + "]"

SteamOverlay
SteamOverlay "achievements"
SteamOverlayWeb "https://example.com"
SteamOverlayStore
Print "overlay " + SteamOverlayEnabled()

Print "achievements " + SteamAchievementCount() + SteamSetAchievement("A") + SteamClearAchievement("A") + SteamAchievementProgress("A", 1, 10)
Print "unknown " + SteamAchievement("A")
Print "texts [" + SteamAchievementName(0) + SteamAchievementName(-1) + SteamAchievementTitle("A") + SteamAchievementText("A") + "]"

Print "stats " + SteamStatType("S") + SteamStat("S") + SteamSetStat("S", 1) + SteamSetStatFloat("S", 1.5) + SteamStoreStats() + SteamResetStats()
Print "float " + SteamStatFloat("S")

Print "cloud " + SteamCloudEnabled() + SteamCloudExists("f") + SteamCloudSize("f") + SteamCloudDelete("f") + SteamCloudCount() + SteamCloudTotal() + SteamCloudFree()
Print "name [" + SteamCloudName(0) + SteamCloudName(-1) + "]"

; An existing file stays as it is when there is nothing to load
f = WriteFile("no_steam.tmp")
WriteLine f, "kept"
CloseFile f
Print "files " + SteamCloudSave("no_steam.tmp") + SteamCloudLoad("no_steam.tmp") + SteamCloudSave("") + SteamCloudLoad("")
f = ReadFile("no_steam.tmp")
Print ReadLine(f)
CloseFile f
DeleteFile "no_steam.tmp"
Print "part file " + FileType("no_steam.tmp.part")

b = CreateBank(4)
Print "banks " + SteamCloudWriteBank("f", b) + SteamCloudReadBank("f")
FreeBank b

Print "boards " + SteamGetScores("B") + SteamGetScores("B", SteamScoresAround, 5) + SteamGetScores("B", SteamScoresFriends) + SteamGetScores("") + SteamSubmitScore("B", 1) + SteamSubmitScore("B", 1, 1)
Print "scores " + SteamScorePlayers("B") + SteamScoreCount() + SteamScoreRank(0) + SteamScoreValue(0) + SteamScoreRank(-1) + "[" + SteamScoreName(0) + SteamScoreUserID(0) + "]"

Print "presence " + SteamSetPresence("status", "x") + SteamSetPresence("status")
SteamClearPresence
Print "hardware " + SteamHardware() + SteamHardwareConfig() + SteamProton() + SteamBigPicture() + SteamKeyboard(0, 0, 100, 20) + SteamKeyboard(0, 0, 100, 20, 3)
SteamHideKeyboard

Delay 50   ; the frame hook without Steam
Print "event " + SteamNextEvent() + SteamEventValue() + "[" + SteamEventText() + "]"
Print "constants " + SteamEventOverlay + SteamEventStats + SteamEventStored + SteamEventAchievement + SteamEventQuit + SteamEventDLC + SteamEventScores + SteamEventScoreSent + SteamEventKeyboard
Print "modes " + SteamScoresTop + SteamScoresAround + SteamScoresFriends
Print "devices " + SteamHardwareDeck + SteamHardwareMachine + SteamHardwareFrame
Print "configs " + SteamConfigLow + SteamConfigMedium + SteamConfigHigh + SteamConfigMax + SteamConfigDeck + SteamConfigMachine + SteamConfigFrame

SteamShutdown
SteamShutdown
Print "done"
End
