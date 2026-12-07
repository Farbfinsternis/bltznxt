; steam480_scores.bb - leaderboards with Valve's test app 480 ("Spacewar")
;
;   steam480_scores              shows the board "Feet Traveled"
;   steam480_scores submit 123   also sends the score 123. Careful: the board is
;                                public, and a player cannot delete an entry.
;
; Leaderboards are set up in the Steamworks settings of your game. The program
; only needs the name. Steam answers later: ask with SteamGetScores and go on
; with the game until the event SteamEventScores arrives. The scores belong to
; that event, so read them before you call SteamNextEvent again.

Const FEET$ = "Feet Traveled"

If Not SteamInit(480)
	Print "Steam not available: " + SteamInitError()
	End
EndIf

args$ = Lower(Trim(CommandLine()))
If Left(args, 7) = "submit "
	score = Int(Mid(args, 8))
	Print "submit " + score + ": " + SteamSubmitScore(FEET, score)
	If WaitFor(SteamEventScoreSent)
		Select SteamEventValue()
			Case -2 : Print "no answer"
			Case -1 : Print "no such board"
			Case 0 : Print "the old score was better"
			Default : Print "new rank " + SteamEventValue()
		End Select
	EndIf
EndIf

ShowScores "top 5", FEET, SteamScoresTop, 5
ShowScores "places 101 to 103", FEET, SteamScoresTop, 3, 101
ShowScores "around the player", FEET, SteamScoresAround, 5
ShowScores "friends", FEET, SteamScoresFriends, 10
ShowScores "a board that does not exist", "NO_SUCH_BOARD", SteamScoresTop, 5

Print "done"
End

Function ShowScores(title$, board$, mode, count, start = 1)
	Print title + ":"
	If Not SteamGetScores(board, mode, count, start)
		Print "  Steam did not take the request"
		Return
	EndIf
	If Not WaitFor(SteamEventScores)
		Print "  no event"
		Return
	EndIf
	If SteamEventValue() = -1 Then Print "  there is no board " + SteamEventText()
	If SteamEventValue() = -2 Then Print "  no answer"
	If SteamEventValue() = 0 Then Print "  no entries"
	For i = 0 To SteamScoreCount() - 1
		Print "  " + SteamScoreRank(i) + ". " + SteamScoreName(i) + "  " + SteamScoreValue(i)
	Next
	If SteamEventValue() >= 0 Then Print "  players on the board: " + SteamScorePlayers(board)
End Function

; Waits up to 10 seconds for an event. A game does not wait like this: it asks
; SteamNextEvent once per frame.
Function WaitFor(kind)
	t = MilliSecs()
	While MilliSecs() - t < 10000
		Delay 20
		Repeat
			ev = SteamNextEvent()
			If ev = kind Then Return True
		Until ev = 0
	Wend
	Return False
End Function
