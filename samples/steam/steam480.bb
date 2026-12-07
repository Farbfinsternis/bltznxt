; steam480.bb - Steam test against Valve's test app 480 ("Spacewar")
;
; Needs the Steam plugin (IDE: Program > Set Up Steam..., or sdk/steam) and a running
; Steam client. Without Steam the program says why and ends normally.
;
;   steam480            reads app, user, language and achievements
;   steam480 achieve    also unlocks ACH_WIN_ONE_GAME, stores it, checks it
;                       and locks it again (test only)

; The event kinds (SteamEventOverlay, SteamEventStored ...) are constants of
; the plugin: no Const needed.

If Not SteamInit(480)
	Print "Steam not available: " + SteamInitError()
	End
EndIf

Print "app " + SteamAppID()
Print "user " + SteamUserName()
Print "language " + SteamLanguage()
Print "owned " + SteamOwned() + ", branch [" + SteamBranch() + "], build " + SteamBuildID()

; 0 on an ordinary computer; SteamHardwareDeck on a Steam Deck. For graphics
; settings ask SteamHardwareConfig: it also knows devices that came later.
Print "hardware " + SteamHardware() + ", config " + SteamHardwareConfig() + ", proton " + SteamProton() + ", big picture " + SteamBigPicture()

; Since Steamworks 1.61 the Steam client syncs the stats before the game
; starts: achievements can be read right after SteamInit.
n = SteamAchievementCount()
Print "achievements " + n
For i = 0 To n - 1
	name$ = SteamAchievementName(i)
	Print "  " + name$ + " = " + SteamAchievement(name$) + "  " + SteamAchievementTitle(name$) + ": " + SteamAchievementText(name$)
Next
Print "unknown name = " + SteamAchievement("NO_SUCH_ACHIEVEMENT")

If Instr(Lower(CommandLine()), "achieve")
	ach$ = "ACH_WIN_ONE_GAME"
	was = SteamAchievement(ach$)
	Print "set " + SteamSetAchievement(ach$)
	Print "store " + SteamStoreStats()
	Print "stored " + WaitEvent(SteamEventStored, 5000)
	Print "now " + SteamAchievement(ach$)
	If was = 0
		Print "clear " + SteamClearAchievement(ach$)
		Print "store " + SteamStoreStats()
		Print "stored " + WaitEvent(SteamEventStored, 5000)
		Print "after " + SteamAchievement(ach$)
	EndIf
EndIf

Print "done"
End

; Waits for an event of the given type; returns its value, -999 on timeout.
; Delay lets the plugin collect Steam's callbacks (frame hook).
Function WaitEvent(kind, ms)
	t = MilliSecs()
	Repeat
		Delay 20
		Repeat
			ev = SteamNextEvent()
			If ev Then Print "  event " + ev + " value " + SteamEventValue() + " " + SteamEventText()
			If ev = kind Then Return SteamEventValue()
		Until ev = 0
	Until MilliSecs() - t > ms
	Return -999
End Function
