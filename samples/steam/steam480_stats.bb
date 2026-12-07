; steam480_stats.bb - stats with Valve's test app 480 ("Spacewar")
;
;   steam480_stats          shows the stats
;   steam480_stats write    also sets NumGames one higher and sends it, then
;                           sets ALL stats of the test app back to 0
;
; A stat can be set up so that it only goes up. Steam then refuses a lower
; value (SteamSetStat returns 0), and only SteamResetStats sets it back,
; together with all the others. The test app has such a stat: NumGames.

If Not SteamInit(480)
	Print "Steam not available: " + SteamInitError()
	End
EndIf

ShowStat "NumGames"
ShowStat "NumWins"
ShowStat "FeetTraveled"
ShowStat "NO_SUCH_STAT"

If Instr(Lower(CommandLine()), "write")
	games = SteamStat("NumGames")
	Print "set higher " + SteamSetStat("NumGames", games + 1)
	Print "store " + SteamStoreStats() + ", answer " + WaitStored()
	ShowStat "NumGames"
	Print "set lower " + SteamSetStat("NumGames", games) + " (0: this stat only goes up)"
	Print "set an integer stat to 1.5: " + SteamSetStatFloat("NumGames", 1.5) + " (0: wrong type)"
	Print "reset " + SteamResetStats()
	Print "store " + SteamStoreStats() + ", answer " + WaitStored()
	ShowStat "NumGames"
EndIf

Print "done"
End

Function ShowStat(name$)
	Select SteamStatType(name)
		Case 1 : Print name + " = " + SteamStat(name)
		Case 2 : Print name + " = " + SteamStatFloat(name) + " (float)"
		Default : Print name + " is unknown"
	End Select
End Function

; Waits until Steam has stored the stats: 1 = OK, -1 = no answer.
; Delay lets the plugin collect Steam's answers.
Function WaitStored()
	t = MilliSecs()
	While MilliSecs() - t < 5000
		Delay 20
		Repeat
			ev = SteamNextEvent()
			If ev = SteamEventStored Then Return SteamEventValue()
		Until ev = 0
	Wend
	Return -1
End Function
