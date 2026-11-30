; Tritt ueber die Suche beim Listen-Server bei und gibt die Zeilen "join:" des
; Logs aus, die nicht vom Zeitpunkt der STUN-Antwort abhaengen.
Include "../common.bb"
NetGameApp "joinvia"
logfile$ = SystemProperty("tempdir") + "bltznxt-joinvia.log"
NetGameLog logfile
NetGameServer "http://127.0.0.1:28811/games"
n = FindNetGames(500)
ok = 0
For i = 1 To n
	If NetGameName(i) = "joinvia" Then ok = JoinNetGame("joinvia", NetGameIP(i))
Next
Print "join " + ok
If ok
	me = CreateNetPlayer("Cleo")
	Delay 500
	StopNetGame
EndIf
NetGameLog ""
f = ReadFile(logfile)
While Not Eof(f)
	l$ = ReadLine(f)
	p = Instr(l, "join: ")
	If p
		l = Mid(l, p)
		If Left(l, 13) = "join: trying " Or Left(l, 18) = "join: also trying " Or Left(l, 13) = "join: joined "
			a = Instr(l, " after ")
			If a Then l = Left(l, a + 6) + "N" + Mid(l, Instr(l, " s", a + 7))
			Print l
		EndIf
	EndIf
Wend
CloseFile f
DeleteFile logfile
